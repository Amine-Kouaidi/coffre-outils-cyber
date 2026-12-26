import { h, vider, champ, bouton } from "../interface/dom.js";
import { charger } from "../interface/travail.js";
import { vueLien } from "./vue-lien.js";

const EXEMPLES = [["Adresse normale", "https://www.exemple.com:443/connexion?id=42#profil"], ["Fausse marque", "https://paypa1-securite.top/login"], ["Piège avec @", "https://google.com@203.0.113.9/photo"]];
export default function ({ entree, noter }) {
  let numero = 0, dernier = "";
  const zone = h("div"), saisie = h("textarea.une-ligne", { rows: 2, spellcheck: false, autocapitalize: "off", placeholder: "https://…", oninput: () => analyser(), onkeydown: (e) => { if (e.key === "Enter") e.preventDefault(); } });
  const mettre = (t) => { saisie.value = t; analyser(); };
  async function analyser() {
    const n = ++numero, { analyserLien, ROLES } = await charger("lien"), t = saisie.value.trim();
    if (n !== numero) return;
    if (!t) return vider(zone, h("p.etat-vide", {}, "Collez une adresse reçue par SMS, par e-mail ou sur un réseau social."));
    const r = analyserLien(t); vider(zone, vueLien(r, ROLES));
    if (!r.erreur && t !== dernier) { if (!dernier) noter(); dernier = t; }
  }
  mettre(entree.texte || "");
  return h("div.colonne", {}, h("div.panneau", {}, champ("Adresse à analyser", saisie, "L'adresse est lue, jamais ouverte."), h("div.actions", {}, h("span.discret", {}, "Exemples :"), EXEMPLES.map(([n, u]) => bouton(n, () => mettre(u), { genre: "petit" })))), zone);
}
