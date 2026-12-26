// Place disponible pour un message dans une image (3 bits par pixel opaque).
export const TETE = 13;
const SURPOIDS = 45 + 16 + 25; // en-tête .coffre + tag + petit bloc d'infos

// On n'utilise que les pixels opaques : le navigateur abîme les couleurs des pixels transparents.
export function compterOpaques(px) { let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] === 255) n++; return n; }
export function capacite(px, chiffre = false) {
  return Math.max(0, Math.floor((compterOpaques(px) * 3) / 8) - TETE - (chiffre ? SURPOIDS : 0));
}
