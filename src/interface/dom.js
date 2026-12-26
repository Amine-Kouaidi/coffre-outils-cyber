// Fabrique des éléments. Le texte passe toujours par des nœuds texte : jamais de HTML venu de l'utilisateur.
import { icone } from "./icones.js";
import { ErreurOutil, tailleLisible } from "../coeur/octets.js";

export function h(nom, props = {}, ...enfants) {
  const [balise, ...classes] = nom.split(".");
  const e = document.createElement(balise || "div");
  if (classes.length) e.className = classes.join(" ");
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = `${e.className} ${v}`.trim();
    else if (k === "style") for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else if (k in e && !["list", "form", "role"].includes(k) && !k.startsWith("aria")) e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  remplir(e, enfants);
  return e;
}
// Comme append, mais ignore les conditions fausses.
export const ajouter = (e, ...enfants) => remplir(e, enfants);
const remplir = (e, enfants) => e.append(...enfants.flat(5).filter((x) => x !== null && x !== undefined && x !== false).map((x) => (x instanceof Node ? x : TEXTES.has(e.tagName) ? insecable(String(x)) : String(x))));
// Typographie française : « et : ne se retrouvent jamais seuls en début ou fin de ligne. Pas dans le code ni les résultats.
const TEXTES = new Set(["P", "STRONG", "SPAN", "SMALL", "H1", "H2", "H3", "LI", "LABEL"]);
const insecable = (t) => t.replace(/« /g, "«\u00a0").replace(/ ([»:?!;%])/g, "\u00a0$1");
export function vider(e, ...enfants) { e.replaceChildren(); remplir(e, enfants); return e; }
export { icone };

let numero = 0;
export const id = (p = "c") => `${p}${++numero}`;
export const bouton = (texte, onclick, { icone: i, genre = "", ...reste } = {}) => h("button.btn", { type: "button", class: genre, onclick, ...reste }, i && icone(i), texte && h("span", {}, texte));
export const boutonIcone = (nom, i, onclick, reste = {}) => h("button.btn-icone", { type: "button", "aria-label": nom, title: nom, onclick, ...reste }, icone(i));

export function boutonCopier(donner, texte = "Copier") {
  const b = bouton(texte, async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(donner()); } catch { ok = copieAncienne(donner()); }
    vider(b, icone(ok ? "check" : "x"), h("span", {}, ok ? "Copié" : "Échec"));
    clearTimeout(b.minuteur);
    b.minuteur = setTimeout(() => vider(b, icone("copy"), h("span", {}, texte)), 1400);
  }, { icone: "copy", genre: "petit" });
  return b;
}
function copieAncienne(t) {
  const z = h("textarea", { value: t, class: "hors-ecran" });
  document.body.append(z); z.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch { /* refusé */ }
  z.remove(); return ok;
}

export const panneau = (titre, ...enfants) => h("section.panneau", {}, titre && h("h2", {}, titre), enfants);
export const champ = (nom, entree, aide) => { entree.id ||= id(); return h("div.champ", {}, h("label", { for: entree.id }, nom), entree, aide && h("p.aide", {}, aide)); };
export function champMotDePasse(nom, { surSaisie, aide, auto = "off" } = {}) {
  const e = h("input", { type: "password", autocomplete: auto, spellcheck: false, autocapitalize: "off", oninput: surSaisie, "data-1p-ignore": true });
  const voir = boutonIcone("Montrer", "eye", () => { const cache = e.type === "password"; e.type = cache ? "text" : "password"; vider(voir, icone(cache ? "eye-off" : "eye")); voir.ariaLabel = voir.title = cache ? "Cacher" : "Montrer"; });
  e.id = id();
  return { el: h("div.champ", {}, h("label", { for: e.id }, nom), h("div.avec-bouton", {}, e, voir), aide && h("p.aide", {}, aide)), entree: e };
}
const ICONE_ALERTE = { fort: "shield-alert", moyen: "triangle-alert", info: "info", bon: "check" };
export const alerte = (gravite, titre, detail, ...plus) => h("div.alerte", { class: gravite, role: gravite === "fort" ? "alert" : undefined }, icone(ICONE_ALERTE[gravite]), h("div", {}, titre && h("strong", {}, titre), detail && h("p", {}, detail), plus));
export const mesure = (nom, valeur, classe = "") => h("div.mesure", { class: classe }, h("span", {}, nom), h("b", {}, valeur));

// Onglets accessibles : flèches gauche et droite pour changer.
export function onglets(liste, surChange) {
  const panneaux = [], barre = h("div.onglets", { role: "tablist" }), zone = h("div.onglets-zone");
  const choisir = (i, focus) => {
    [...barre.children].forEach((b, j) => { b.ariaSelected = String(i === j); b.tabIndex = i === j ? 0 : -1; if (panneaux[j]) panneaux[j].hidden = i !== j; });
    if (focus) barre.children[i].focus();
    surChange?.(i);
  };
  liste.forEach(({ nom, icone: ic, contenu }, i) => {
    const pid = id("p"), b = h("button", { type: "button", role: "tab", id: id("t"), "aria-controls": pid, onclick: () => choisir(i), onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); choisir((i + d + liste.length) % liste.length, true); } } }, ic && icone(ic), nom);
    const p = h("div", { id: pid, role: "tabpanel", "aria-labelledby": b.id }, contenu);
    panneaux.push(p); barre.append(b); zone.append(p);
  });
  choisir(0);
  return { el: h("div.bloc-onglets", {}, barre, zone), choisir };
}

// Zone de dépôt : glisser, cliquer, ou coller une image.
export function zoneFichier({ texte = "Déposez un fichier ici", aide = "", accepte = "", max = 1e9, plusieurs = false, surFichier }) {
  const e = h("input", { type: "file", accept: accepte, multiple: plusieurs, class: "hors-ecran", id: id("f"), onchange: () => { donner([...e.files]); e.value = ""; } });
  const nom = h("strong", {}, texte), sous = h("span", {}, aide || `${tailleLisible(max)} maximum`), erreur = h("p.erreur", { role: "alert", hidden: true });
  const z = h("label.depot", { for: e.id }, icone("upload"), h("div", {}, nom, sous));
  const donner = async (fichiers) => {
    erreur.hidden = true;
    if (!fichiers.length) return;
    try {
      for (const f of fichiers) if (f.size > max) throw new ErreurOutil(`« ${f.name} » pèse ${tailleLisible(f.size)}. Le maximum est ${tailleLisible(max)}.`);
      await surFichier(plusieurs ? fichiers : fichiers[0]);
    } catch (x) { erreur.textContent = messageErreur(x); erreur.hidden = false; }
  };
  for (const t of ["dragenter", "dragover"]) z.addEventListener(t, (ev) => { ev.preventDefault(); z.classList.add("dessus"); });
  for (const t of ["dragleave", "drop"]) z.addEventListener(t, () => z.classList.remove("dessus"));
  z.addEventListener("drop", (ev) => { ev.preventDefault(); ev.stopPropagation(); donner([...ev.dataTransfer.files]); });
  return { el: h("div.depot-bloc", {}, e, z, erreur), donner, montrer: (f) => { nom.textContent = f.name; sous.textContent = `${tailleLisible(f.size)} · cliquez pour changer`; z.classList.add("plein"); }, vide: () => { nom.textContent = texte; sous.textContent = aide || `${tailleLisible(max)} maximum`; z.classList.remove("plein"); } };
}

export function progression() {
  const barre = h("i"), texte = h("span"), el = h("div.progres", { hidden: true, role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100 }, h("div", {}, barre), texte);
  return { el, montrer(p, t) { el.hidden = false; barre.style.width = `${Math.round(p * 100)}%`; el.ariaValueNow = Math.round(p * 100); texte.textContent = `${t}… ${Math.round(p * 100)} %`; }, cacher() { el.hidden = true; } };
}
export const messageErreur = (e) => {
  if (e instanceof ErreurOutil || e?.name === "ErreurOutil") return e.message;
  console.warn("Coffre :", e);
  return "Quelque chose n'a pas marché. Réessayez, ou essayez un autre fichier.";
};
export function telecharger(blob, nom) {
  const u = URL.createObjectURL(blob), a = h("a", { href: u, download: nom });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
let zoneAnnonces;
export function annoncer(titre, detail = "", ic = "check") {
  zoneAnnonces ||= document.body.appendChild(h("div.annonces", { role: "status", "aria-live": "polite" }));
  const a = h("div.annonce", {}, icone(ic), h("div", {}, h("strong", {}, titre), detail && h("p", {}, detail)));
  zoneAnnonces.append(a);
  while (zoneAnnonces.children.length > 3) zoneAnnonces.firstChild.remove();
  setTimeout(() => { a.classList.add("part"); setTimeout(() => a.remove(), 300); }, 5200);
}
