import { h, vider, icone, bouton, annoncer } from "../interface/dom.js";
import { RANGEMENTS, lire, ecrire, oublier, garde } from "../interface/stockage.js";
import { THEMES, themeActuel, changerTheme, reglerAnimations } from "../interface/theme.js";

export default function ({ surSortie, rejouerPorte }) {
  const cartes = h("div.themes", { role: "group", "aria-label": "Thème" }), peindre = () => vider(cartes, THEMES.map((t) => h("button.theme-carte", { type: "button", "data-theme": t.id, "aria-pressed": String(themeActuel() === t.id), onclick: () => changerTheme(t.id) }, h("span.theme-apercu", { "aria-hidden": "true" }, h("i"), h("i"), h("i")), h("span", {}, icone(t.icone), h("strong", {}, t.nom)), h("small", {}, t.texte))));
  document.addEventListener("theme", peindre); surSortie(() => document.removeEventListener("theme", peindre)); peindre();
  const anim = h("div.choix", { role: "group", "aria-label": "Animations" }, [["auto", "Comme mon appareil"], ["oui", "Toujours"], ["non", "Réduites"]].map(([v, t]) => h("button", { type: "button", "aria-pressed": String(lire("animations", "auto") === v), onclick: (e) => { reglerAnimations(v); for (const b of anim.children) b.ariaPressed = String(b === e.currentTarget); } }, t)));
  const porte = h("input", { type: "checkbox", checked: lire("porte", true) !== false, onchange: () => ecrire("porte", porte.checked) });
  const donnees = h("ul.donnees");
  const lister = () => vider(donnees, Object.entries(RANGEMENTS).map(([k, t]) => h("li", {}, h("span", {}, t), h("span.discret", {}, garde(k) ? "Gardé ici" : "Rien"), garde(k) ? bouton("Effacer", () => { oublier(k); if (k === "theme") changerTheme("dark", false); if (k === "animations") reglerAnimations("auto", false); document.dispatchEvent(new Event("progres")); document.dispatchEvent(new Event("raccourcis")); lister(); annoncer("Effacé", t); }, { icone: "trash-2", genre: "petit" }) : h("span"))));
  lister();
  return h("div.colonne.etroit", {}, h("section.panneau.pile", {}, h("h2", {}, "Thème"), cartes),
    h("section.panneau.pile", {}, h("h2", {}, "Animations"), anim, h("label.case", {}, porte, h("span", {}, "Montrer la porte du coffre au début de chaque session")), h("div.actions", {}, bouton("Revoir l'ouverture", rejouerPorte, { icone: "play" }))),
    h("section.panneau.pile", {}, h("h2", {}, "Ce qui est gardé sur cet appareil"), h("p", {}, "Aucun compte, aucun serveur, aucune statistique. La page a l'interdiction technique de contacter Internet. Les mots de passe, jetons, liens et fichiers ne sont jamais enregistrés."), donnees),
    h("section.panneau.pile", {}, h("h2", {}, "Raccourcis"), h("dl.touches", {}, [[["Ctrl", "K"], "Chercher un outil ou lancer une commande"], [["↑", "↓"], "Choisir dans la liste"], [["Entrée"], "Ouvrir"], [["Échap"], "Fermer"]].map(([t, d]) => h("div", {}, h("dt", {}, t.map((x) => h("kbd", {}, x))), h("dd", {}, d)))), h("p.aide", {}, "Commandes dans la recherche : « hash bonjour », « lien https://… », « mdp … », « encoder … », « decoder … », « generer ».")));
}
