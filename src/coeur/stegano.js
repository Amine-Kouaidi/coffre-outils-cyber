// Cache un message dans le dernier bit des couleurs (LSB : bit de poids faible).
// En-tête caché : "CFR" + version (1) + drapeau chiffré (1) + taille (4) + contrôle CRC-32 (4) = 13 octets.
import { crc32 } from "./png.js";
import { versOctets, versTexte, coller, ErreurOutil } from "./octets.js";
import { chiffrerOctets, dechiffrerOctets } from "./chiffrement.js";
import { TETE, compterOpaques, capacite } from "./capacite.js";

function* places(px) {
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] === 255) { yield i; yield i + 1; yield i + 2; }
}

export async function cacher(image, message, mdp = "", surProgres = () => {}) {
  if (!message) throw new ErreurOutil("Écrivez un message à cacher.");
  const libre = capacite(image.pixels, Boolean(mdp)), clair = versOctets(message);
  if (clair.length > libre) throw new ErreurOutil(`Message trop long : ${clair.length} octets pour ${libre} disponibles. Prenez une image plus grande.`);
  surProgres(0.05, mdp ? "Chiffrement du message" : "Préparation");
  const charge = mdp ? await chiffrerOctets(clair, mdp) : clair;
  const tete = new Uint8Array(TETE), v = new DataView(tete.buffer);
  tete.set([67, 70, 82, 1, mdp ? 1 : 0]); v.setUint32(5, charge.length); v.setUint32(9, crc32(charge));
  const tout = coller(tete, charge), px = new Uint8ClampedArray(image.pixels), pl = places(px);
  if (tout.length * 8 > compterOpaques(px) * 3) throw new ErreurOutil("Message trop long pour cette image.");
  let changes = 0;
  for (let i = 0; i < tout.length; i++) {
    for (let b = 7; b >= 0; b--) { const p = pl.next().value, bit = (tout[i] >> b) & 1; if ((px[p] & 1) !== bit) { px[p] ^= 1; changes++; } }
    if (i % 20000 === 0) surProgres(0.3 + (0.4 * i) / tout.length, "Écriture dans les pixels");
  }
  return { image: { ...image, pixels: px }, changes, octets: tout.length, libre };
}

export async function extraire(image, mdp = "") {
  const pl = places(image.pixels);
  const lire = (n) => {
    const o = new Uint8Array(n);
    for (let i = 0; i < n; i++) { let x = 0; for (let b = 0; b < 8; b++) { const p = pl.next(); if (p.done) throw new ErreurOutil("Aucun message de ce coffre dans cette image.", "rien"); x = (x << 1) | (image.pixels[p.value] & 1); } o[i] = x; }
    return o;
  };
  const tete = lire(TETE), v = new DataView(tete.buffer);
  if (tete[0] !== 67 || tete[1] !== 70 || tete[2] !== 82 || tete[3] !== 1 || tete[4] > 1) throw new ErreurOutil("Aucun message de ce coffre dans cette image. Elle n'en a jamais eu, ou une recompression l'a effacé.", "rien");
  const taille = v.getUint32(5);
  if (taille > (image.pixels.length / 4) * 3 / 8) throw new ErreurOutil("Le message caché est abîmé.", "abime");
  const charge = lire(taille);
  if (crc32(charge) !== v.getUint32(9)) throw new ErreurOutil("Un message a bien été caché ici, mais l'image a été modifiée depuis : il est perdu.", "abime");
  if (!tete[4]) return { message: versTexte(charge), chiffre: false };
  if (!mdp) throw new ErreurOutil("Un message est caché ici, et il est protégé par un mot de passe.", "mdp");
  try { return { message: versTexte(await dechiffrerOctets(charge, mdp)), chiffre: true }; }
  catch { throw new ErreurOutil("Mot de passe incorrect.", "mdp"); }
}

// Montre le dernier bit de chaque couleur en noir et blanc : le message devient visible à l'œil.
export function imageDesBits({ largeur, hauteur, pixels }) {
  const px = new Uint8ClampedArray(pixels.length);
  for (let i = 0; i < pixels.length; i += 4) { for (let c = 0; c < 3; c++) px[i + c] = pixels[i + c] & 1 ? 255 : 0; px[i + 3] = 255; }
  return { largeur, hauteur, pixels: px };
}
