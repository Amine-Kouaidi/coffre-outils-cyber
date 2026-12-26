// Chiffrements historiques : César et Vigenère. À but pédagogique uniquement.
const A = 65;
// On enlève les accents : é devient e, sinon ces lettres resteraient en clair.
export const sansAccents = (t) => t.replace(/œ/g, "oe").replace(/Œ/g, "OE").replace(/æ/g, "ae").replace(/Æ/g, "AE").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const modulo = (n) => ((n % 26) + 26) % 26;

function decalerLettre(c, n) {
  const base = c >= "a" && c <= "z" ? 97 : c >= "A" && c <= "Z" ? A : 0;
  return base ? String.fromCharCode(base + modulo(c.charCodeAt(0) - base + n)) : c;
}
export const cesar = (texte, decalage) => Array.from(sansAccents(texte), (c) => decalerLettre(c, decalage)).join("");

// Fréquences des lettres en français (en %), pour deviner quel essai ressemble à du français.
const FREQ = [8.4, 1.06, 3.03, 4.18, 17.26, 1.12, 1.27, 0.92, 7.34, 0.31, 0.05, 6.01, 2.96, 7.13, 5.26, 3.01, 0.99, 6.55, 8.08, 7.07, 5.74, 1.32, 0.04, 0.45, 0.3, 0.12];
function ecartFrancais(texte) {
  const n = new Array(26).fill(0);
  let total = 0;
  for (const c of texte.toUpperCase()) { const i = c.charCodeAt(0) - A; if (i >= 0 && i < 26) { n[i]++; total++; } }
  if (!total) return Infinity;
  return n.reduce((s, x, i) => s + (x - (total * FREQ[i]) / 100) ** 2 / ((total * FREQ[i]) / 100), 0);
}
// Les 26 essais ; « probable » marque celui qui ressemble le plus à du français.
export function forceBrute(texte) {
  const essais = Array.from({ length: 26 }, (_, d) => ({ decalage: d, texte: cesar(texte, -d) }));
  const ecarts = essais.map((e) => ecartFrancais(e.texte));
  const mieux = ecarts.indexOf(Math.min(...ecarts));
  return essais.map((e, i) => ({ ...e, probable: i === mieux && Number.isFinite(ecarts[i]) }));
}

export const nettoyerCle = (cle) => sansAccents(cle).toUpperCase().replace(/[^A-Z]/g, "");

// Chaque lettre du texte avance (ou recule) de la valeur de la lettre de la clé.
export function vigenere(texte, cle, sens = 1) {
  const k = nettoyerCle(cle);
  if (!k) return { texte: "", etapes: [] };
  let j = 0;
  const etapes = Array.from(sansAccents(texte), (c) => {
    if (!/[a-z]/i.test(c)) return { avant: c, cle: "", apres: c };
    const lettre = k[j % k.length];
    const tour = Math.floor(j++ / k.length);
    return { avant: c, cle: lettre, apres: decalerLettre(c, sens * (lettre.charCodeAt(0) - A)), tour };
  });
  return { texte: etapes.map((e) => e.apres).join(""), etapes };
}
