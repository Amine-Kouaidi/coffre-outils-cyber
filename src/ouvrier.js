// Travailleur en arrière-plan : la page reste fluide pendant les gros calculs.
import { empreintes } from "./coeur/empreintes.js";
import { chiffrer, dechiffrer } from "./coeur/chiffrement.js";
import { cacher, extraire, imageDesBits } from "./coeur/stegano.js";
import { ecrirePng, lirePng } from "./coeur/png.js";
import { lireQr } from "./coeur/qr.js";

const progres = (p, texte) => postMessage({ progres: p, texte });
const TACHES = {
  empreintes: ({ blob, noms }) => empreintes(blob, progres, noms),
  chiffrer: ({ blob, infos, mdp }) => chiffrer(blob, infos, mdp, progres),
  dechiffrer: ({ blob, mdp }) => dechiffrer(blob, mdp, progres),
  lirePng: (o) => lirePng(o),
  lireQr: (image) => lireQr(image),
  extraire: ({ image, mdp }) => extraire(image, mdp),
  async cacher({ image, message, mdp }) {
    const r = await cacher(image, message, mdp, progres);
    progres(0.75, "Écriture du PNG");
    const png = await ecrirePng(r.image);
    // On relit le fichier fabriqué avant de dire que ça a marché.
    progres(0.9, "Vérification");
    if ((await extraire(await lirePng(png), mdp)).message !== message) throw new Error("relecture différente");
    return { png, changes: r.changes, octets: r.octets };
  },
  bits: async (image) => ecrirePng(imageDesBits(image)),
};
onmessage = async ({ data: { tache, donnees } }) => {
  try { postMessage({ resultat: await TACHES[tache](donnees) }); }
  catch (e) {
    const prevue = e?.name === "ErreurOutil";
    postMessage({ erreur: prevue ? e.message : e?.name === "RangeError" ? "Pas assez de mémoire pour ce fichier." : "Le calcul a échoué. Réessayez avec un autre fichier.", code: e?.code, interne: prevue ? "" : String(e?.stack || e) });
  }
};
