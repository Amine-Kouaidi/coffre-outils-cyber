// Générateur de mots de passe et de phrases de passe.
import { auHasard, choisir, melanger } from "./hasard.js";
import { LISTE } from "./mots.js";
import { ErreurOutil } from "./octets.js";

export const CLASSES = {
  minuscules: "abcdefghijklmnopqrstuvwxyz",
  majuscules: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  chiffres: "0123456789",
  symboles: "!@#$%&*+-_=?.:;()[]{}",
};
const AMBIGUS = /[lI1|O0o]/g;

// Au moins un caractère de chaque famille cochée, le reste au hasard, puis on mélange.
export function genererMotDePasse({ longueur = 18, minuscules = true, majuscules = true, chiffres = true, symboles = true, sansAmbigus = false } = {}) {
  const choix = { minuscules, majuscules, chiffres, symboles };
  const familles = Object.keys(CLASSES).filter((c) => choix[c]).map((c) => (sansAmbigus ? CLASSES[c].replace(AMBIGUS, "") : CLASSES[c]));
  if (!familles.length) throw new ErreurOutil("Cochez au moins une famille de caractères.");
  if (longueur < familles.length) throw new ErreurOutil("La longueur est trop petite pour contenir chaque famille.");
  const tout = familles.join("");
  // On retire et on recommence si une famille manque : tous les résultats possibles restent équiprobables.
  for (let essai = 0; essai < 2000; essai++) {
    const c = Array.from({ length: longueur }, () => tout[auHasard(tout.length)]);
    if (familles.every((f) => c.some((x) => f.includes(x)))) return { texte: c.join(""), bits: longueur * Math.log2(tout.length) };
  }
  const force = familles.map((f) => f[auHasard(f.length)]);
  while (force.length < longueur) force.push(tout[auHasard(tout.length)]);
  return { texte: melanger(force).join(""), bits: longueur * Math.log2(tout.length) };
}

// Phrase de passe : des mots au hasard, une majuscule et un nombre à un endroit au hasard.
export function genererPhrase(n = 7, separateur = "-") {
  const mots = Array.from({ length: n }, () => choisir(LISTE));
  const place = auHasard(n);
  mots[place] = mots[place][0].toUpperCase() + mots[place].slice(1) + auHasard(100);
  return { texte: mots.join(separateur), bits: n * Math.log2(LISTE.length) + Math.log2(n * 100) };
}

// Force d'un tirage au hasard : ici on connaît la vraie entropie.
export function forceTirage(bits) {
  if (bits < 45) return { niveau: 1, nom: "Fragile" };
  if (bits < 65) return { niveau: 2, nom: "Moyenne" };
  if (bits < 80) return { niveau: 3, nom: "Bonne" };
  return { niveau: 4, nom: "Très solide" };
}
