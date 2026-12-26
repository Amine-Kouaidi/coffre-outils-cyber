import { h, vider, icone, bouton, boutonIcone, boutonCopier, champ, onglets, alerte } from "../interface/dom.js";
import { cesar, forceBrute, vigenere, nettoyerCle, sansAccents } from "../coeur/classique.js";

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", NS = "http://www.w3.org/2000/svg";
const svg = (n, a, t) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (t) e.textContent = t; return e; };

function roueCesar(surDecalage) {
  const s = svg("svg", { viewBox: "-160 -160 320 320", class: "roue", role: "slider", tabindex: 0, "aria-label": "Roue de César : décalage", "aria-valuemin": 0, "aria-valuemax": 25 });
  const anneau = (r, classe) => { const g = svg("g", { class: classe }); [...ABC].forEach((l, i) => { const a = (i / 26) * 360, c = svg("g", { transform: `rotate(${a})` }); c.append(svg("line", { x1: 0, y1: -(r - 15), x2: 0, y2: -(r + 15), transform: `rotate(${360 / 52})` }), svg("text", { x: 0, y: -r, "text-anchor": "middle", "dominant-baseline": "central" }, l)); g.append(c); }); return g; };
  const dedans = anneau(98, "dedans"), centre = svg("text", { class: "centre", "text-anchor": "middle", "dominant-baseline": "central", y: -6 });
  s.append(svg("circle", { r: 152, class: "fond1" }), anneau(132, "dehors"), svg("circle", { r: 116, class: "fond2" }), dedans, svg("circle", { r: 78, class: "fond3" }), svg("path", { d: "M-13 -151 h26 v72 h-26 z", class: "repere" }), centre, svg("text", { class: "sous-centre", "text-anchor": "middle", y: 32 }, "décalage"));
  let angle = 0, valeur = 0, prise = null;
  const angleSouris = (e) => { const b = s.getBoundingClientRect(); return (Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180) / Math.PI; };
  s.addEventListener("pointerdown", (e) => { prise = { a: angleSouris(e), v: valeur }; s.setPointerCapture(e.pointerId); });
  s.addEventListener("pointermove", (e) => { if (prise) { const d = Math.round((((prise.a - angleSouris(e)) % 360) + 360) % 360 / (360 / 26)); surDecalage((prise.v + d) % 26); } });
  for (const t of ["pointerup", "pointercancel"]) s.addEventListener(t, () => { prise = null; });
  s.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); surDecalage((valeur + d + 26) % 26); } });
  return { el: s, tourner(d) { let delta = ((d - valeur) % 26 + 26) % 26; if (delta > 13) delta -= 26; angle -= delta * (360 / 26); valeur = d; dedans.style.transform = `rotate(${angle}deg)`; centre.textContent = String(d); s.setAttribute("aria-valuenow", d); } };
}

function tableau() {
  const lignes = [...ABC].map((k, i) => h("tr", {}, h("th", { scope: "row" }, k), [...ABC].map((_, j) => h("td", {}, ABC[(i + j) % 26]))));
  const tete = h("tr", {}, h("td"), [...ABC].map((l) => h("th", { scope: "col" }, l)));
  const el = h("div.tabula", { tabIndex: 0, role: "region", "aria-label": "Tableau de Vigenère" }, h("table", {}, h("thead", {}, tete), h("tbody", {}, lignes)));
  let anciens = [];
  return { el, montrer(clair, cle) {
    anciens.forEach((x) => x.classList.remove("ligne", "colonne-t", "croix")); anciens = [];
    if (!clair) return;
    const c = ABC.indexOf(clair), k = ABC.indexOf(cle), mettre = (x, cl) => { x.classList.add(cl); anciens.push(x); };
    for (let j = 0; j <= c + 1; j++) mettre(lignes[k].children[j], "ligne");
    mettre(tete.children[c + 1], "colonne-t"); for (let i = 0; i <= k; i++) mettre(lignes[i].children[c + 1], "colonne-t");
    const x = lignes[k].children[c + 1]; mettre(x, "croix");
    if (el.scrollWidth > el.clientWidth + 4) el.scrollTo({ left: x.offsetLeft - el.clientWidth / 2, behavior: "smooth" });
  } };
}

export default function ({ entree, noter, surSortie, reduit }) {
  let note = false; const compter = () => { if (!note) { note = true; noter(); } };
  // ---------- César ----------
  let decalage = 3, sens = 1;
  const texte = h("textarea", { rows: 4, spellcheck: false, oninput: () => { compter(); cesarMaj(); } }), sortie = h("pre"), brute = h("ol.force-brute"), curseur = h("input", { type: "range", min: 0, max: 25, value: 3, oninput: () => regler(+curseur.value) });
  const roue = roueCesar((d) => regler(d)), phrase = h("p.discret");
  const sensBoutons = h("div.choix", { role: "group", "aria-label": "Sens" }, [[1, "Chiffrer"], [-1, "Déchiffrer"]].map(([v, t]) => h("button", { type: "button", onclick: () => { sens = v; cesarMaj(); } }, t)));
  function regler(d) { decalage = d; curseur.value = d; compter(); cesarMaj(); }
  function cesarMaj() {
    [...sensBoutons.children].forEach((b, i) => { b.ariaPressed = String((i ? -1 : 1) === sens); });
    roue.tourner(decalage); sortie.textContent = cesar(texte.value, sens * decalage) || "…";
    phrase.textContent = sens > 0 ? `Lettre du grand cercle → lettre du petit cercle : A devient ${ABC[decalage]}.` : `Lettre du petit cercle → lettre du grand cercle : ${ABC[decalage]} redevient A.`;
    const t = texte.value.trim();
    vider(brute, t ? forceBrute(t.slice(0, 400)).map((e) => h("li", { class: e.probable && t.length > 7 ? "probable" : "" }, h("button", { type: "button", title: "Utiliser ce décalage", onclick: () => { sens = -1; regler(e.decalage); } }, h("b", {}, String(e.decalage)), h("code", {}, e.texte), e.probable && t.length > 7 && h("span.etiquette.bon", {}, "Le plus proche du français")))) : h("li.discret", {}, "Écrivez un message codé au-dessus : les 26 possibilités s'affichent ici."));
  }
  const vueCesar = h("div.colonne", {}, h("div.panneau.grille-cesar", {}, h("div.pile", {}, sensBoutons, champ("Texte", texte, "Les accents sont retirés : é devient e."), h("div.champ", {}, h("span.titre-champ", {}, "Résultat"), h("div.sortie", {}, sortie, boutonCopier(() => sortie.textContent))), champ("Décalage", curseur), phrase), h("div.roue-bloc", {}, roue.el, h("p.aide", {}, "Tournez la roue avec la souris ou les flèches du clavier."))),
    h("section.panneau", {}, h("h2", {}, "Attaque par force brute"), h("p.discret", {}, "Il n'existe que 26 décalages. On les essaie tous, puis on lit. Cliquez sur une ligne pour régler la roue."), brute));

  // ---------- Vigenère ----------
  let sv = 1, etape = 0, lecture = 0, etapes = [];
  const vt = h("textarea", { rows: 3, spellcheck: false, value: "ATTAQUEZ A L AUBE", oninput: () => { compter(); vigMaj(); } }), vc = h("input", { type: "text", value: "CITRON", spellcheck: false, autocapitalize: "characters", maxLength: 200, oninput: () => { compter(); vigMaj(); } }), vs = h("pre"), rep = h("div.repetition"), table = tableau(), calcul = h("p.calcul", { "aria-live": "polite" }), souci = h("div");
  const sensV = h("div.choix", { role: "group", "aria-label": "Sens" }, [[1, "Chiffrer"], [-1, "Déchiffrer"]].map(([v, t]) => h("button", { type: "button", onclick: () => { sv = v; vigMaj(); } }, t)));
  const jouer = bouton("Lire l'animation", () => (lecture ? pause() : lire()), { icone: "play", genre: "principal" });
  const pause = () => { clearInterval(lecture); lecture = 0; vider(jouer, icone("play"), h("span", {}, "Lire l'animation")); };
  const lire = () => { if (etapes.length < 2) return; if (etape >= etapes.length - 1) etape = -1; vider(jouer, icone("pause"), h("span", {}, "Pause")); const pas = () => { if (etape >= etapes.length - 1) return pause(); etape++; montrer(); }; pas(); lecture = setInterval(pas, reduit() ? 1800 : 1100); };
  surSortie(pause);
  const aller = (d) => { pause(); if (etapes.length) { etape = Math.min(etapes.length - 1, Math.max(0, etape + d)); montrer(); } };
  function vigMaj() {
    pause(); [...sensV.children].forEach((b, i) => { b.ariaPressed = String((i ? -1 : 1) === sv); });
    const cle = nettoyerCle(vc.value), r = vigenere(vt.value, vc.value, sv);
    vider(souci, !cle && alerte("moyen", null, "La clé doit contenir au moins une lettre."), cle.length === 1 && alerte("info", null, "Avec une seule lettre, Vigenère devient un simple César."));
    vs.textContent = r.texte || "…"; etapes = r.etapes.map((e, i) => ({ ...e, i })).filter((e) => e.cle);
    vider(rep, r.etapes.slice(0, 160).map((e) => h("div", { class: e.cle ? (e.tour % 2 ? "pair" : "impair") : "blanc" }, h("span", {}, e.avant === " " ? "\u00a0" : e.avant), h("b", {}, e.cle || "\u00a0"), h("span", {}, e.apres === " " ? "\u00a0" : e.apres))));
    etape = 0; montrer();
  }
  function montrer() {
    const e = etapes[etape]; [...rep.children].forEach((x) => x.classList.toggle("ici", Boolean(e) && x === rep.children[e.i]));
    if (!e) { table.montrer(); calcul.textContent = "Écrivez un texte et une clé."; return; }
    const [clair, code] = sv > 0 ? [e.avant, e.apres] : [e.apres, e.avant], C = clair.toUpperCase(), D = code.toUpperCase();
    table.montrer(C, e.cle);
    vider(calcul, sv > 0 ? ["Colonne ", h("b", {}, C), ", ligne ", h("b", {}, e.cle), " : on lit ", h("b.res", {}, D), h("small", {}, `${ABC.indexOf(C)} + ${ABC.indexOf(e.cle)} = ${ABC.indexOf(D)} (modulo 26)`)] : ["Ligne ", h("b", {}, e.cle), ", on cherche ", h("b", {}, D), " : la colonne donne ", h("b.res", {}, C), h("small", {}, `${ABC.indexOf(D)} − ${ABC.indexOf(e.cle)} = ${ABC.indexOf(C)} (modulo 26)`)]);
  }
  const vueVig = h("div.colonne", {}, h("div.panneau.grille-2", {}, h("div.pile", {}, sensV, champ("Texte", vt), champ("Clé", vc, "Les lettres de la clé donnent le décalage : A = 0, B = 1, C = 2…"), souci), h("div.pile", {}, h("div.champ", {}, h("span.titre-champ", {}, "Résultat"), h("div.sortie", {}, vs, boutonCopier(() => vs.textContent))), h("div.champ", {}, h("span.titre-champ", {}, "La clé se répète sous le texte"), rep, h("p.aide", {}, "Texte, clé, résultat. Le fond change à chaque nouvelle répétition : c'est cette régularité qui permet de casser le code.")))),
    h("section.panneau", {}, h("h2", {}, "Le tableau de Vigenère"), calcul, h("div.actions", {}, boutonIcone("Lettre d'avant", "skip-back", () => aller(-1)), jouer, boutonIcone("Lettre d'après", "skip-forward", () => aller(1))), table.el));

  const o = onglets([{ nom: "César", icone: "rotate-ccw", contenu: vueCesar }, { nom: "Vigenère", icone: "scroll-text", contenu: vueVig }], pause);
  texte.value = "Rendez-vous a midi";
  if (entree.texte) { const t = sansAccents(entree.texte); if (entree.onglet) { vt.value = t; sv = -1; } else { texte.value = t; sens = -1; } }
  cesarMaj(); vigMaj(); if (entree.onglet) o.choisir(entree.onglet);
  return h("div.colonne", {}, alerte("moyen", null, "Codes historiques : ils ne protègent aucune donnée aujourd'hui."), o.el);
}
