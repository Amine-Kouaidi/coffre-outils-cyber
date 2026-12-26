// Petites fonctions sur les octets, utilisées partout.
export const versOctets = (texte) => new TextEncoder().encode(texte);
export const versTexte = (octets) => new TextDecoder("utf-8", { fatal: true }).decode(octets);
export const enHex = (octets) => Array.from(octets, (o) => o.toString(16).padStart(2, "0")).join("");

export function coller(...morceaux) {
  const total = new Uint8Array(morceaux.reduce((n, m) => n + m.length, 0));
  let place = 0;
  for (const m of morceaux) { total.set(m, place); place += m.length; }
  return total;
}

export function tailleLisible(n) {
  if (n < 1000) return `${n} octet${n > 1 ? "s" : ""}`;
  const unites = ["Ko", "Mo", "Go"];
  let i = -1;
  do { n /= 1000; i++; } while (n >= 999.95 && i < 2);
  return `${n.toLocaleString("fr-FR", { maximumFractionDigits: n < 10 ? 2 : 1 })} ${unites[i]}`;
}

// Erreur prévue : son message est fait pour être montré tel quel.
export class ErreurOutil extends Error {
  constructor(message, code = "") { super(message); this.name = "ErreurOutil"; this.code = code; }
}
