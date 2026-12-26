import { h, vider, icone, bouton, boutonCopier, panneau, zoneFichier, alerte, mesure, messageErreur, telecharger } from "../interface/dom.js";
import { charger } from "../interface/travail.js";
import { tailleLisible } from "../coeur/octets.js";

const ETIQUETTES = { fort: "Sensible", moyen: "Personnel", info: "Technique" };
export default function ({ entree, noter, surSortie }) {
  const adresses = [], url = (b) => { const u = URL.createObjectURL(b); adresses.push(u); return u; };
  surSortie(() => adresses.forEach((u) => URL.revokeObjectURL(u)));
  const zone = h("div.colonne", { "aria-live": "polite" });
  const depot = zoneFichier({ texte: "Photo à examiner", aide: "Lecture : JPEG, PNG, WebP, HEIC, AVIF, TIFF. Nettoyage : JPEG, PNG et WebP.", accepte: "image/*,.heic,.heif,.avif,.tif,.tiff", max: 80e6, surFichier: analyser });

  async function analyser(f) {
    vider(zone);
    const outil = await charger("metadonnees"), octets = new Uint8Array(await f.arrayBuffer()), avant = await outil.lireMetadonnees(octets);
    depot.montrer(f); noter();
    const sensibles = avant.infos.filter((i) => i.gravite === "fort").length, poids = avant.blocs.reduce((s, b) => s + b.taille, 0);
    const affichable = ["JPEG", "PNG", "WebP", "GIF", "AVIF"].includes(avant.format.nom);
    const resultat = h("div.colonne"), contenu = avant.infos.length > 0 && panneau("Ce que contient la photo", tableau(avant.infos));
    const nettoyer = bouton("Supprimer les métadonnées", async () => {
      nettoyer.disabled = true; vider(resultat);
      try { await montrerApres(await outil.nettoyer(octets)); } catch (e) { resultat.append(alerte("fort", "Rien n'a été nettoyé", messageErreur(e))); nettoyer.disabled = false; }
    }, { icone: "camera-off", genre: "principal" });
    async function montrerApres(n) {
      const apres = await outil.lireMetadonnees(n.octets), b = new Blob([n.octets], { type: n.format.mime }), nom = `${f.name.replace(/\.[^.]+$/, "")}-propre.${n.format.ext}`;
      const reste = new Set(apres.infos.map((i) => i.nom + i.valeur)), sensiblesRestants = apres.infos.filter((i) => i.gravite !== "info").length, partis = avant.infos.filter((i) => !reste.has(i.nom + i.valeur)).length;
      noter(); if (contenu) contenu.hidden = true;
      vider(resultat, h("section.panneau", {}, h("div.bandeau", { "data-etat": sensiblesRestants ? "moyen" : "bon" }, icone(sensiblesRestants ? "triangle-alert" : "check"), h("div", {}, h("strong", {}, sensiblesRestants ? "Nettoyage partiel" : "Photo nettoyée"), h("p", {}, `La nouvelle image a été relue : ${partis} information${partis > 1 ? "s" : ""} supprimée${partis > 1 ? "s" : ""}, ${apres.infos.length} restante${apres.infos.length > 1 ? "s" : ""}.`))),
        h("div.mesures", {}, mesure("Avant", tailleLisible(f.size)), mesure("Après", tailleLisible(b.size)), mesure("Pixels", "Inchangés")),
        h("div.actions", {}, bouton("Télécharger la photo propre", () => telecharger(b, nom), { icone: "download", genre: "principal" })),
        n.retires.length > 0 && h("p.discret", {}, "Blocs retirés du fichier : " + n.retires.map((r) => `${r.nom} (${tailleLisible(r.taille)})`).join(", ") + "."),
        n.orientation > 0 && h("p.discret", {}, "Le sens de la photo est gardé, sinon elle s'afficherait couchée."),
        h("p.aide", {}, "L'original n'a pas été modifié. C'est la nouvelle photo qu'il faut partager.")),
        avant.infos.length > 0 && panneau("Avant et après", tableau(avant.infos, (i) => (reste.has(i.nom + i.valeur) ? h("span.etiquette.info", {}, "Gardé") : h("span.etiquette.bon", {}, "Supprimé")), "Après")));
      nettoyer.disabled = false;
    }
    const verdict = sensibles ? ["fort", "shield-alert", "Cette photo en dit beaucoup"] : avant.infos.some((i) => i.gravite === "moyen") ? ["moyen", "triangle-alert", "Quelques informations personnelles"] : avant.infos.length ? ["neutre", "info", "Seulement des réglages techniques"] : ["neutre", "info", "Aucune métadonnée trouvée"];
    vider(zone, h("section.panneau.grille-photo", {}, affichable ? h("img", { src: url(f), alt: "Photo choisie" }) : h("div.sans-apercu", {}, icone("image"), `Pas d'aperçu pour ${avant.format.nom}`),
      h("div.pile", {}, h("div.bandeau", { "data-etat": verdict[0] }, icone(verdict[1]), h("div", {}, h("strong", {}, verdict[2]), h("p", {}, `${avant.format.nom} · ${tailleLisible(f.size)}${poids ? ` · ${tailleLisible(poids)} de métadonnées` : ""}`))),
        avant.gps && alerte("fort", "Lieu exact de la photo", `${avant.gps.latitude.toFixed(5)}, ${avant.gps.longitude.toFixed(5)}. Avec ces chiffres, on retrouve l'endroit sur une carte.`, boutonCopier(() => `${avant.gps.latitude}, ${avant.gps.longitude}`, "Copier la position")),
        avant.miniature && alerte("moyen", "Une miniature est cachée dans le fichier", "Elle peut montrer la photo d'avant, même si vous l'avez recadrée depuis.", h("img.miniature", { src: url(new Blob([avant.miniature], { type: "image/jpeg" })), alt: "Miniature cachée" })),
        avant.format.nettoyable ? h("div.actions", {}, nettoyer) : alerte("moyen", `Le ${avant.format.nom} se lit, mais ne se nettoie pas ici`, "Exportez la photo en JPEG depuis votre appareil, puis revenez la nettoyer."),
        avant.format.nettoyable && !avant.infos.length && h("p.aide", {}, avant.blocs.length ? "Le fichier contient quand même des blocs à retirer." : "Il n'y a rien à retirer dans ce fichier."))),
    resultat, contenu);
  }
  const tableau = (infos, extra, titre) => h("div.tableau", {}, h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Information"), h("th", {}, "Valeur"), h("th", {}, extra ? titre : "Type"))), h("tbody", {}, infos.map((i) => h("tr", {}, h("td", {}, i.nom, h("small", {}, i.titre)), h("td.valeur", {}, i.valeur), h("td", {}, extra ? extra(i) : h("span.etiquette", { class: i.gravite }, ETIQUETTES[i.gravite])))))));
  if (entree.fichier) depot.donner([entree.fichier]);
  return h("div.colonne", {}, h("div.panneau", {}, depot.el), zone);
}
