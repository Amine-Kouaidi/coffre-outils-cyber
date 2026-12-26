// Vrai hasard du navigateur, sans le biais du « % » (qui favorise les petits nombres).
export function auHasard(max) {
  const limite = Math.floor(2 ** 32 / max) * max;
  const t = new Uint32Array(1);
  do crypto.getRandomValues(t); while (t[0] >= limite);
  return t[0] % max;
}
export const choisir = (liste) => liste[auHasard(liste.length)];
export function melanger(liste) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) { const j = auHasard(i + 1); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
export const octetsAuHasard = (n) => crypto.getRandomValues(new Uint8Array(n));
