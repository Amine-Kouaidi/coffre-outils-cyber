// Recherche Ctrl + K : outils, synonymes, commandes, et reconnaissance de ce qu'on colle.
import { h, vider, icone } from "./dom.js";
import { PAGES, page } from "../outils/liste.js";
import { recents } from "./stockage.js";
import { reconnaitre } from "../coeur/algos.js";

const plat = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[-'’]/g, " ").trim();
const COMMANDES = {
  mdp: ["password-lab", "Tester ce mot de passe"], lien: ["url-analyzer", "Analyser ce lien"], hash: ["hash-lab", "Calculer l'empreinte de ce texte"], encoder: ["encoder", "Encoder ce texte"], decoder: ["encoder", "Décoder ce texte", { sens: "decoder" }],
  cesar: ["classical-crypto-lab", "Casser ce code de César"], jwt: ["jwt-inspector", "Lire ce jeton"],
};
// Note de ressemblance : début du nom, puis mot qui commence pareil, puis présence simple.
export function chercher(texte) {
  const q = plat(texte), mots = q.split(/\s+/).filter(Boolean);
  if (!mots.length) return [];
  return PAGES.map((p) => {
    const nom = plat(p.nom), tout = plat(`${p.nom} ${p.mots || ""} ${p.bref || ""}`), liste = tout.split(/\s+/); let note = 0;
    if (nom.startsWith(q)) note += 100; if (plat(p.mots || "").includes(q)) note += 60;
    for (const m of mots) { if (liste.includes(m)) note += 20; else if (liste.some((x) => x.startsWith(m))) note += 12; else if (m.length > 3 && tout.includes(m)) note += 4; else if (m.length > 2) return { p, note: 0 }; }
    return { p, note };
  }).filter((r) => r.note > 0).sort((a, b) => b.note - a.note).map((r) => r.p);
}
export function deviner(brut) {
  const t = brut.trim(), l = [], cmd = /^(\S+)\s+([\s\S]+)$/.exec(t), cle = cmd && plat(cmd[1]);
  if (cmd && Object.hasOwn(COMMANDES, cle)) { const [id, nom, plus] = COMMANDES[cle]; l.push({ id, nom, entree: { texte: cmd[2], ...plus } }); }
  if (/^generer$/.test(plat(t))) l.push({ id: "password-lab", nom: "Créer un mot de passe", entree: { onglet: 1 } });
  if (/^(bearer\s+)?eyJ[\w-]+\.[\w-]+\.[\w-]*$/i.test(t)) l.push({ id: "jwt-inspector", nom: "Lire ce jeton JWT", entree: { texte: t } });
  else if (/^(https?:\/\/|www\.)\S+$/i.test(t) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(t)) l.push({ id: "url-analyzer", nom: "Analyser ce lien", entree: { texte: t } });
  const e = reconnaitre(t); if (e && !/\s/.test(t)) l.push({ id: "hash-lab", nom: `Comparer cette empreinte ${e.nom} à un fichier`, entree: { attendu: t } });
  return l;
}

export function creerRecherche(aller) {
  let choix = [], ici = 0, avant = null;
  const saisie = h("input", { type: "text", role: "combobox", "aria-expanded": "true", "aria-controls": "resultats", "aria-label": "Chercher un outil", placeholder: "Que cherchez-vous ?", spellcheck: false, autocomplete: "off", autocapitalize: "off", oninput: () => peindre() });
  const liste = h("div.resultats", { id: "resultats", role: "listbox", "aria-label": "Résultats" });
  const boite = h("dialog.recherche", { "aria-label": "Recherche" }, h("div.recherche-haut", {}, icone("search"), saisie, h("kbd", {}, "Échap")), liste, h("div.recherche-bas", { "aria-hidden": "true" }, h("span", {}, h("kbd", {}, "↑"), h("kbd", {}, "↓"), "choisir"), h("span", {}, h("kbd", {}, "Entrée"), "ouvrir"), h("span", {}, "Essayez « hash bonjour »")));
  document.body.append(boite);
  boite.addEventListener("click", (e) => { if (e.target === boite) fermer(); });
  boite.addEventListener("close", () => { if (!boite.open) avant?.focus?.(); });
  saisie.addEventListener("keydown", (e) => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d && choix.length) { e.preventDefault(); marquer((ici + d + choix.length) % choix.length); }
    if (e.key === "Enter") { e.preventDefault(); if (choix[ici]) prendre(choix[ici]); }
  });
  function marquer(i) { ici = i; [...liste.querySelectorAll("[role=option]")].forEach((x, j) => { x.ariaSelected = String(i === j); if (i === j) { x.scrollIntoView({ block: "nearest" }); saisie.setAttribute("aria-activedescendant", x.id); } }); }
  function prendre(c) { avant = null; fermer(); aller(c.id, c.entree); }
  const option = (c, i) => { const p = page(c.id); return h("div.resultat", { role: "option", id: `res-${i}`, onmousemove: () => ici !== i && marquer(i), onclick: () => prendre(c) }, icone(p.icone), h("div", {}, h("strong", {}, c.nom || p.nom), h("span", {}, c.nom ? p.nom : p.bref || "Retour à l'accueil")), icone("corner-down-left")); };
  function peindre() {
    const t = saisie.value; ici = 0;
    if (!t.trim()) {
      const r = recents().filter(page), reste = PAGES.filter((p) => !r.includes(p.id)); choix = [...r.map((id) => ({ id })), ...reste.map((p) => ({ id: p.id }))];
      vider(liste, r.length > 0 && h("h3", {}, "Derniers outils"), choix.slice(0, r.length).map(option), h("h3", {}, "Tout le coffre"), choix.slice(r.length).map((c, i) => option(c, i + r.length)));
    } else {
      choix = [...deviner(t), ...chercher(t).map((p) => ({ id: p.id }))];
      vider(liste, choix.length ? choix.map(option) : h("p.etat-vide", {}, "Aucun outil ne correspond. Essayez « photo », « lien » ou « chiffrer »."));
    }
    if (choix.length) marquer(0); else saisie.removeAttribute("aria-activedescendant");
  }
  const ouvrir = () => { if (boite.open) return; avant = document.activeElement; saisie.value = ""; boite.showModal(); peindre(); saisie.focus(); }, fermer = () => boite.open && boite.close();
  document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") { e.preventDefault(); if (document.body.classList.contains("porte-fermee")) return; if (boite.open) fermer(); else ouvrir(); } });
  return ouvrir;
}
