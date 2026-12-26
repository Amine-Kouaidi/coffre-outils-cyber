import { h, vider, icone, boutonIcone, bouton, zoneFichier } from "../interface/dom.js";
import { OUTILS, CATEGORIES, page } from "./liste.js";
import { favoris, recents, basculerFavori } from "../interface/stockage.js";
import { progres } from "../interface/progres.js";
import { DEFIS } from "../coeur/defis.js";
import { jaugeNiveau } from "./cyber-challenges.js";

// Une carte = un casier de la salle des coffres : la porte s'entrouvre au survol.
function casier(o, i, aller) {
  const p = progres(), servi = p.actions[o.id] || 0;
  const etoile = h("button.etoile", { type: "button", onclick: (e) => { e.preventDefault(); e.stopPropagation(); basculerFavori(o.id); dire(); document.dispatchEvent(new Event("raccourcis")); } }, icone("star"));
  const dire = () => { const f = favoris().includes(o.id); etoile.ariaPressed = String(f); etoile.ariaLabel = etoile.title = `${f ? "Retirer" : "Mettre"} ${o.nom} ${f ? "des" : "en"} favori${f ? "s" : ""}`; };
  dire();
  const lien = h("a.casier-lien", { href: `#/${o.id}`, onclick: (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (document.documentElement.classList.contains("reduit")) return aller(o.id); el.classList.add("ouvre"); setTimeout(() => aller(o.id), 230); } }, o.nom);
  const el = h("li.casier", { "data-icone": o.icone }, h("div.casier-fond", { "aria-hidden": "true" }), h("div.casier-porte", {}, h("div.casier-haut", {}, h("span.casier-icone", {}, icone(o.icone)), h("span.casier-num", { "aria-hidden": "true" }, String(i + 1).padStart(2, "0"))), h("h3", {}, lien), h("p", {}, o.bref), h("div.casier-bas", {}, h("span.temoin", { class: servi ? "allume" : "", title: servi ? `Utilisé ${servi} fois` : "Jamais utilisé" }), h("span", {}, CATEGORIES[o.cat]))), etoile);
  return el;
}

// Propose les outils qui savent traiter le fichier déposé.
function propositions(f) {
  const image = f.type.startsWith("image/") || /\.(heic|heif|avif|tiff?)$/i.test(f.name), coffre = /\.coffre$/i.test(f.name), l = [];
  if (coffre) l.push(["file-encryption", "Le rouvrir avec son mot de passe"]);
  if (image) l.push(["privacy-cleaner", "Voir ce que la photo révèle"], ["qr-inspector", "Lire un QR code"], ["steganography-lab", "Chercher un message caché", 1]);
  l.push(["hash-lab", "Calculer son empreinte"]); if (!coffre) l.push(["file-encryption", "Le protéger par mot de passe"]);
  return l;
}

export default function ({ aller, ouvrirRecherche, surSortie }) {
  const choix = h("div.propositions", { "aria-live": "polite" });
  const depot = zoneFichier({ texte: "Déposez un fichier", aide: "Le coffre vous propose le bon outil", max: 2e9, surFichier: (f) => { depot.montrer(f); vider(choix, propositions(f).map(([id, t, onglet]) => h("button", { type: "button", onclick: () => aller(id, { fichier: f, onglet }) }, icone(page(id).icone), h("span", {}, h("strong", {}, t), h("small", {}, page(id).nom)), icone("chevron-right")))); choix.querySelector("button")?.focus(); } });
  const acces = h("div.acces");
  const peindreAcces = () => {
    const f = favoris().map(page).filter(Boolean), r = recents().map(page).filter((o) => o && OUTILS.includes(o)).slice(0, 5), rang = (t, ic, l) => h("div.rang", {}, h("h2", {}, icone(ic), t), h("div", {}, l.map((o) => h("a.puce", { href: `#/${o.id}` }, icone(o.icone), o.nom))));
    acces.hidden = !f.length && !r.length; vider(acces, f.length > 0 && rang("Favoris", "star", f), r.length > 0 && rang("Récents", "history", r));
  };
  document.addEventListener("raccourcis", peindreAcces); surSortie(() => document.removeEventListener("raccourcis", peindreAcces)); peindreAcces();
  const p = progres(), suivant = DEFIS.find((d) => !p.defis[d.id]?.fini);
  return h("div.colonne.tableau-bord", {},
    h("section.accueil", {}, h("div.accueil-texte", {}, h("h1", { tabIndex: -1 }, "La salle des coffres"), h("p", {}, "Dix outils pour vérifier, protéger et comprendre. Tout se passe dans cette page : rien ne part sur Internet."), h("button.grande-recherche", { type: "button", onclick: ouvrirRecherche }, icone("search"), h("span", {}, "Chercher un outil, coller un lien ou un jeton"), h("kbd", {}, "Ctrl K"))), h("div.accueil-depot", {}, depot.el, choix)),
    acces,
    h("section", {}, h("h2.hors-ecran", {}, "Les outils"), h("ul.casiers", {}, OUTILS.map((o, i) => casier(o, i, aller)),
      h("li.bande-defi", {}, jaugeNiveau(p), h("div", {}, h("strong", {}, suivant ? suivant.titre : "Les dix défis sont réussis"), h("span", {}, suivant ? `Prochain défi · ${suivant.niveau} · ${suivant.xp} XP` : "Vous avez fait le tour du coffre.")), bouton(suivant ? "Relever le défi" : "Voir mes badges", () => aller("cyber-challenges", suivant ? { sous: suivant.id } : {}), { icone: "flag", genre: "principal" })))));
}
