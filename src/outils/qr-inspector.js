import { h, vider, icone, boutonCopier, zoneFichier, alerte, mesure } from "../interface/dom.js";
import { charger, travailler, lirePixels } from "../interface/travail.js";
import { vueLien } from "./vue-lien.js";
import { typeQr } from "../coeur/qr-type.js";

export default function ({ entree, noter, surSortie }) {
  const adresses = [], zone = h("div.colonne", { "aria-live": "polite" });
  const depot = zoneFichier({ texte: "Image avec un QR code", aide: "Glissez-la, choisissez-la, ou collez une capture avec Ctrl + V", accepte: "image/*", max: 40e6, surFichier: lire });
  const coller = (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); depot.donner([f]); } };
  document.addEventListener("paste", coller);
  surSortie(() => { document.removeEventListener("paste", coller); adresses.forEach((u) => URL.revokeObjectURL(u)); });

  async function lire(f) {
    vider(zone, h("p.etat-vide", {}, "Lecture de l'image…"));
    let r, image;
    try { image = await lirePixels(f); r = await travailler("lireQr", { largeur: image.largeur, hauteur: image.hauteur, pixels: image.pixels }); } catch (e) { vider(zone); throw e; }
    depot.montrer(f); noter();
    const t = typeQr(r.texte), u = URL.createObjectURL(f); adresses.push(u);
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), poly = document.createElementNS(NS, "polygon");
    svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true");
    poly.setAttribute("points", r.coins.map((c) => `${c.x * 100},${c.y * 100}`).join(" ")); svg.append(poly);
    let analyse = null, signals = t.signals;
    if (t.type === "lien") { const { analyserLien, ROLES } = await charger("lien"); const l = analyserLien(r.texte); signals = l.signals || []; analyse = vueLien(l, ROLES); analyse.dataset.niveau = l.niveau || "vigilance"; }
    const pire = signals.some((s) => s.gravite === "fort") || analyse?.dataset.niveau === "eleve" ? ["fort", "shield-alert", "Risque élevé"] : signals.some((s) => s.gravite === "moyen") ? ["moyen", "triangle-alert", "À vérifier"] : ["neutre", "info", "Aucun signe particulier"];
    vider(zone, h("section.panneau.grille-photo", {}, h("div.cadre-qr", {}, h("img", { src: u, alt: "Image analysée" }), svg),
      h("div.pile", {}, h("div.bandeau", { "data-etat": pire[0] }, icone(pire[1]), h("div", {}, h("strong", {}, pire[2]), h("p", {}, signals.length ? signals.map((s) => s.titre).slice(0, 4).join(", ") + "." : "Rien d'étrange dans le contenu. Cela ne prouve pas qu'il est fiable."))),
        h("div.sortie", {}, h("pre", {}, r.texte || "(données binaires)"), boutonCopier(() => r.texte)),
        h("div.mesures", {}, mesure("Type", t.nom), mesure("Contenu", `${r.octets} octets`), mesure("Version du QR", String(r.version))),
        h("p.discret", {}, icone("lock"), " Ce contenu a été lu, pas ouvert."))),
    t.champs.length > 0 && h("section.panneau", {}, h("h2", {}, t.nom), h("dl.fiche", {}, t.champs.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, h("code", {}, v)))))),
    t.type !== "lien" && t.signals.length > 0 && h("div.pile", {}, t.signals.map((s) => alerte(s.gravite, s.titre, s.detail))),
    analyse, analyse && alerte("info", "Et les redirections ?", "Elles ne sont pas vérifiées : il faudrait contacter le site, donc lui signaler votre visite. Méfiez-vous surtout des liens raccourcis."));
  }
  if (entree.fichier) depot.donner([entree.fichier]);
  return h("div.colonne", {}, h("div.panneau", {}, depot.el), zone);
}
