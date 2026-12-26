// Empreintes d'un fichier, lues morceau par morceau : la mémoire ne se remplit pas.
import { createMD5, createSHA1, createSHA256, createSHA512 } from "hash-wasm";
import { ErreurOutil } from "./octets.js";
import { ALGOS, TAILLE_MAX } from "./algos.js";

const FABRIQUES = { "SHA-256": createSHA256, "SHA-512": createSHA512, "SHA-1": createSHA1, MD5: createMD5 };

export async function empreintes(blob, surProgres = () => {}, noms = Object.keys(ALGOS)) {
  if (blob.size > TAILLE_MAX) throw new ErreurOutil("Fichier trop gros (2 Go maximum).");
  const calculs = await Promise.all(noms.map((n) => FABRIQUES[n]()));
  calculs.forEach((c) => c.init());
  const pas = 4 << 20;
  for (let p = 0; p < blob.size; p += pas) {
    let o;
    try { o = new Uint8Array(await blob.slice(p, p + pas).arrayBuffer()); } catch { throw new ErreurOutil("Lecture impossible : le fichier a été déplacé, modifié ou c'est un dossier."); }
    for (const c of calculs) c.update(o);
    surProgres(Math.min(1, (p + pas) / blob.size), "Calcul des empreintes");
  }
  return Object.fromEntries(noms.map((n, i) => [n, calculs[i].digest("hex")]));
}
