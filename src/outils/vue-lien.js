// Affiche l'analyse d'un lien. Partagé par URL Analyzer et QR Inspector. Le lien n'est jamais cliquable.
import { h, vider, icone, alerte, mesure } from "../interface/dom.js";

export function vueLien(r, ROLES) {
  if (r.erreur) return h("div.pile", {}, alerte("moyen", "Adresse illisible", r.erreur));
  const role = h("div.explication", { "aria-live": "polite" });
  const montrer = (p, b) => {
    const [nom, texte] = ROLES[p.role];
    for (const x of liens.children) x.classList.toggle("actif", x === b);
    vider(role, h("b", { class: `r-${p.role}` }, nom), h("p", {}, texte));
  };
  const liens = h("div.adresse", { role: "group", "aria-label": "Parties de l'adresse" }, r.parties.map((p) => {
    const b = h("button", { type: "button", class: `r-${p.role}`, "aria-label": `${ROLES[p.role][0]} : ${p.texte}`, onmouseenter: () => montrer(p, b), onfocus: () => montrer(p, b), onclick: () => montrer(p, b) }, p.texte);
    return b;
  }));
  const legende = h("div.legende", {}, r.parties.map((p) => h("div", { class: `r-${p.role}` }, h("span", {}, ROLES[p.role][0]), h("code", {}, p.texte.replace(/^[.:?#]|[.@]$|:\/\/$/g, "") || p.texte))));
  const principal = r.parties.findIndex((p) => p.role === "domaine" || p.role === "ip");
  montrer(r.parties[Math.max(0, principal)], liens.children[Math.max(0, principal)]);
  const etat = { eleve: "fort", vigilance: "moyen", aucun: "neutre" }[r.niveau], ic = { eleve: "shield-alert", vigilance: "triangle-alert", aucun: "info" }[r.niveau];
  return h("div.colonne", {},
    h("section.panneau", {}, h("h2", {}, "L'adresse, morceau par morceau"), liens, role, legende, r.sansProtocole && h("p.aide", {}, "Aucun protocole n'est écrit : le navigateur essaiera d'abord https ou http.")),
    h("section.panneau", {}, h("div.bandeau", { "data-etat": etat }, icone(ic), h("div", {}, h("strong", {}, r.verdict), h("p", {}, r.type === "web" ? ["Vrai domaine : ", h("b", {}, r.domaine), r.officiel ? " (site connu de l'outil)" : ""] : "Ce lien ne mène pas à un site web."))),
      r.signals.length > 0 && h("div.pile", {}, r.signals.map((s) => alerte(s.gravite, s.titre, s.detail))),
      h("p.avertissement", {}, icone("info"), "Cette analyse regarde seulement comment l'adresse est écrite. Elle ne garantit pas l'absence d'hameçonnage : en cas de doute, tapez vous-même l'adresse du site.")),
    r.parametres.length > 0 && h("section.panneau", {}, h("h2", {}, "Paramètres envoyés au site"), h("div.tableau", {}, h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Nom"), h("th", {}, "Valeur"), h("th", {}, "Remarque"))), h("tbody", {}, r.parametres.map((p) => h("tr", {}, h("td", {}, h("code", {}, p.nom)), h("td", {}, h("code", {}, p.valeur || "(vide)")), h("td", {}, p.sensible ? h("span.etiquette.moyen", {}, `Peut-être ${p.sensible}`) : p.redirige ? h("span.etiquette.moyen", {}, "Redirection") : h("span.discret", {}, "Rien de particulier")))))))));
}
