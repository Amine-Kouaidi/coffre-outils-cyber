// Fiches des algorithmes et comparaison d'empreintes (sans la partie calcul, plus lourde).
export const ALGOS = {
  "SHA-256": { bits: 256, etat: "recommande", note: "Le bon choix aujourd'hui." },
  "SHA-512": { bits: 512, etat: "recommande", note: "Plus long, tout aussi sûr." },
  "SHA-1": { bits: 160, etat: "obsolete", note: "Obsolète : on sait fabriquer deux fichiers différents avec la même empreinte depuis 2017." },
  MD5: { bits: 128, etat: "obsolete", note: "Obsolète : deux fichiers différents avec la même empreinte se fabriquent en quelques secondes." },
};
export const TAILLE_MAX = 2e9;

// Combien de bits changent entre deux empreintes : environ la moitié, c'est l'effet avalanche.
export function comparerBits(a, b) {
  const bits = (h) => Array.from(h, (c) => parseInt(c, 16).toString(2).padStart(4, "0")).join("");
  const x = bits(a), y = bits(b), carte = Array.from(x, (c, i) => c !== y[i]);
  return { carte, differents: carte.filter(Boolean).length, total: carte.length };
}
export function reconnaitre(texte) {
  const t = texte.trim().toLowerCase().replace(/^(sha-?(256|512|1)|md5)\s*[:=]\s*/, "").split(/\s+/)[0] || "";
  if (!/^[0-9a-f]+$/.test(t)) return null;
  const nom = { 32: "MD5", 40: "SHA-1", 64: "SHA-256", 128: "SHA-512" }[t.length];
  return nom ? { nom, valeur: t } : null;
}
