import { h, vider, icone, boutonCopier, bouton, champ, alerte, mesure, messageErreur } from "../interface/dom.js";
import { lireJwt, CLAIMS, DATES } from "../coeur/jwt.js";

// Affiche du JSON en couleurs, avec les dates traduites et les données sensibles soulignées.
function json(v, marques, chemin = "", niveau = 0) {
  const pas = "  ".repeat(niveau + 1), fin = "  ".repeat(niveau);
  if (v === null || typeof v !== "object") return h("span", { class: v === null ? "j-nul" : `j-${typeof v}` }, JSON.stringify(v));
  const tab = Array.isArray(v), l = Object.entries(v);
  if (!l.length) return tab ? "[]" : "{}";
  if (niveau > 12) return "…";
  return [tab ? "[" : "{", "\n", l.map(([k, x], i) => { const c = chemin ? `${chemin}.${k}` : k; return h("span", { class: marques.has(c) ? `j-ligne ${marques.get(c)}` : "j-ligne" }, pas, !tab && [h("span.j-cle", {}, JSON.stringify(k)), ": "], json(x, marques, c, niveau + 1), i < l.length - 1 ? "," : "", !chemin && DATES.includes(k) && typeof x === "number" && Math.abs(x) < 8.64e12 && h("span.j-note", {}, `  ← ${new Date(x * 1000).toLocaleString("fr-FR")}`), "\n"); }), fin, tab ? "]" : "}"];
}
const duree = (ms) => { const m = Math.round(ms / 6e4); return m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 6) / 10} h`.replace(".", ",") : `${Math.round(m / 1440)} jours`; };
function exemple() {
  const b = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), t = Math.floor(Date.now() / 1000);
  return `${b({ alg: "HS256", typ: "JWT" })}.${b({ iss: "https://exemple.fr", sub: "42", name: "Camille", role: "membre", iat: t - 600, exp: t + 3000 })}.${btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

export default function ({ entree, noter }) {
  const zone = h("div.colonne", { "aria-live": "polite" }); let note = false;
  const saisie = h("textarea.mono", { rows: 5, spellcheck: false, autocapitalize: "off", placeholder: "eyJhbGciOi…", oninput: () => lire() });
  function lire() {
    if (!saisie.value.trim()) return vider(zone, h("p.etat-vide", {}, "Collez un jeton pour voir ses trois parties."));
    let r; try { r = lireJwt(saisie.value); } catch (e) { return vider(zone, alerte("moyen", "Ce n'est pas un JWT lisible", messageErreur(e))); }
    if (!note) { note = true; noter(); }
    const marques = new Map(r.sensibles.filter((s) => s.gravite !== "info").map((s) => [s.chemin, s.gravite]));
    const etat = { expire: ["fort", "x"], "non-expire": ["neutre", "info"], "pas-encore": ["moyen", "triangle-alert"], "sans-date": ["moyen", "triangle-alert"] }[r.etat.code];
    const bloc = (cl, titre, aide, contenu, copie) => h("section.panneau.jwt-bloc", { class: cl }, h("div.jwt-tete", {}, h("div", {}, h("h2", {}, titre), h("p.discret", {}, aide)), copie && boutonCopier(copie)), contenu);
    vider(zone,
      h("section.panneau", {}, h("div.jeton", { "aria-label": "Les trois parties du jeton" }, h("span.p1", {}, r.parties[0]), ".", h("span.p2", {}, r.parties[1]), ".", h("span.p3", {}, r.parties[2] || "(vide)")),
        h("div.bandeau", { "data-etat": etat[0] }, icone(etat[1]), h("div", {}, h("strong", {}, r.etat.titre), h("p", {}, r.etat.detail))),
        h("div.mesures", {}, mesure("Algorithme annoncé", r.alg || "aucun"), r.dates.iat && r.dates.exp && mesure("Durée de vie", duree(r.dates.exp - r.dates.iat)), mesure("Signature", r.tailleSignature ? `${r.tailleSignature} octets` : "absente")),
        h("p.avertissement", {}, icone("info"), "Ce jeton est décodé, pas vérifié. Seul le serveur qui possède la clé peut dire si la signature est bonne.")),
      h("div.grille-2.jwt", {}, bloc("p1", "Header", "Comment le jeton est signé", h("pre.json", {}, json(r.entete, new Map())), () => JSON.stringify(r.entete, null, 2)),
        bloc("p2", "Payload", "Ce que le jeton raconte, lisible par tous", h("pre.json", {}, json(r.contenu, marques)), () => JSON.stringify(r.contenu, null, 2))),
      bloc("p3", "Signature", `${r.famille} : ${r.role}`, h("p", {}, r.parties[2] ? "Elle est calculée à partir des deux premières parties et d'une clé. Si on change une lettre du contenu, elle ne correspond plus. Il faut la clé pour le contrôler." : "Il n'y en a pas.")),
      (r.signals.length > 0 || r.sensibles.length > 0) && h("section.panneau", {}, h("h2", {}, "Points à regarder"), h("div.pile", {}, r.signals.map((s) => alerte(s.gravite, s.titre, s.detail)), r.sensibles.map((s) => alerte(s.gravite, `« ${s.chemin} » est lisible`, s.detail)))),
      h("section.panneau", {}, h("h2", {}, "Les claims"), h("div.tableau", {}, h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Nom"), h("th", {}, "Valeur"), h("th", {}, "Signification"))), h("tbody", {}, Object.entries(r.contenu).slice(0, 100).map(([k, v]) => h("tr", {}, h("td", {}, h("code", {}, k)), h("td.valeur", {}, r.dates[k] ? r.dates[k].toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "medium" }) : typeof v === "object" ? JSON.stringify(v) : String(v)), h("td", {}, (Object.hasOwn(CLAIMS, k) && CLAIMS[k]) || h("span.discret", {}, "Propre à ce site")))))))));
  }
  saisie.value = entree.texte || ""; lire();
  return h("div.colonne", {}, h("div.panneau", {}, champ("Jeton JWT", saisie, "Il n'est ni envoyé ni enregistré."), h("div.actions", {}, bouton("Mettre un exemple", () => { saisie.value = exemple(); lire(); }, { genre: "petit" }), bouton("Effacer", () => { saisie.value = ""; lire(); saisie.focus(); }, { genre: "petit", icone: "x" }))), zone);
}
