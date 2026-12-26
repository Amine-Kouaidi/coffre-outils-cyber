// Charge les morceaux lourds à la demande et envoie les longs calculs en arrière-plan.
import { ErreurOutil } from "../coeur/octets.js";
import { lisibleExact } from "../coeur/png.js";

const enCours = new Map();
export function charger(nom) {
  if (window.Coffre?.[nom]) return Promise.resolve(window.Coffre[nom]);
  if (!enCours.has(nom)) enCours.set(nom, new Promise((ok, non) => {
    const s = document.createElement("script");
    s.src = `site/${nom}.js`; s.onload = () => ok(window.Coffre[nom]);
    s.onerror = () => { enCours.delete(nom); s.remove(); non(new ErreurOutil(`Il manque le fichier site/${nom}.js. Gardez le dossier du coffre complet.`)); };
    document.head.append(s);
  }));
  return enCours.get(nom);
}
let adresse;
// Un travailleur par tâche : quand il finit, sa mémoire (et la clé) disparaît avec lui.
export function travailler(tache, donnees, surProgres = () => {}, transferts = []) {
  let w, arreter;
  const p = (async () => {
    adresse ||= URL.createObjectURL(new Blob([await charger("ouvrier")], { type: "text/javascript" }));
    return new Promise((ok, non) => {
      arreter = () => { w?.terminate(); non(new ErreurOutil("Annulé.", "annule")); };
      w = new Worker(adresse);
      w.onmessage = ({ data: m }) => {
        if (m.progres !== undefined) return surProgres(m.progres, m.texte);
        w.terminate();
        if (m.erreur) { if (m.interne) console.warn("Coffre :", m.interne); return non(new ErreurOutil(m.erreur, m.code)); }
        ok(m.resultat);
      };
      w.onerror = (e) => { e.preventDefault?.(); w.terminate(); non(new ErreurOutil("Le calcul s'est arrêté. Le fichier est peut-être trop gros pour cet ordinateur.")); };
      w.postMessage({ tache, donnees }, transferts);
    });
  })();
  return Object.assign(p, { annuler: () => arreter?.() });
}

export const TAILLE_IMAGE = 60e6;
// Pixels d'une image. Pour un PNG simple on lit les octets nous-mêmes : les valeurs sont exactes.
export async function lirePixels(fichier) {
  const o = new Uint8Array(await fichier.arrayBuffer());
  if (lisibleExact(o)) return { ...(await travailler("lirePng", o)), exact: true };
  let im;
  try { im = await createImageBitmap(fichier, { colorSpaceConversion: "none" }); } catch { throw new ErreurOutil("Ce fichier n'est pas une image que le navigateur sait lire."); }
  if (im.width * im.height > 50e6) throw new ErreurOutil("Image trop grande (50 millions de pixels maximum).");
  const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
  const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0); im.close();
  return { largeur: c.width, hauteur: c.height, pixels: x.getImageData(0, 0, c.width, c.height).data, exact: false };
}
