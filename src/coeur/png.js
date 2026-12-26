// Lecture et écriture de PNG sans perte, pixel par pixel.
// On le fait nous-mêmes car certains navigateurs modifient légèrement les pixels lus depuis un canvas,
// ce qui détruirait un message caché. La compression, elle, vient du navigateur.
import { coller, ErreurOutil } from "./octets.js";

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
export const estPng = (o) => SIGNATURE.every((x, i) => o[i] === x);

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
export function crc32(octets, depart = 0) {
  let c = ~depart;
  for (let i = 0; i < octets.length; i++) c = TABLE[(c ^ octets[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}
const passer = async (octets, flux) => new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(flux)).arrayBuffer());

export function* morceauxPng(o) {
  if (!estPng(o)) throw new ErreurOutil("Ce fichier n'est pas un PNG.");
  const vue = new DataView(o.buffer, o.byteOffset, o.byteLength);
  let p = 8;
  while (p + 12 <= o.length) {
    const taille = vue.getUint32(p), type = String.fromCharCode(...o.subarray(p + 4, p + 8));
    if (p + 12 + taille > o.length) throw new ErreurOutil("Ce PNG est abîmé ou incomplet.");
    yield { type, debut: p, fin: p + 12 + taille, donnees: o.subarray(p + 8, p + 8 + taille) };
    p += 12 + taille;
    if (type === "IEND") return;
  }
  throw new ErreurOutil("Ce PNG est abîmé ou incomplet.");
}
export function tailleImagePng(o) {
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength);
  return { largeur: v.getUint32(16), hauteur: v.getUint32(20), profondeur: o[24], couleur: o[25], entrelace: o[28] };
}
// Vrai si on peut lire les pixels exacts (8 bits, RVB ou RVBA, non entrelacé).
export const lisibleExact = (o) => estPng(o) && o.length > 33 && o[24] === 8 && (o[25] === 2 || o[25] === 6) && o[28] === 0;

export async function lirePng(o) {
  const { largeur, hauteur, couleur } = tailleImagePng(o), n = couleur === 6 ? 4 : 3;
  if (largeur * hauteur > 50e6) throw new ErreurOutil("Image trop grande (50 millions de pixels maximum).");
  const idat = [];
  let trns = null;
  for (const m of morceauxPng(o)) { if (m.type === "IDAT") idat.push(m.donnees); if (m.type === "tRNS") trns = m.donnees; }
  let brut;
  try { brut = await passer(coller(...idat), new DecompressionStream("deflate")); } catch { throw new ErreurOutil("Ce PNG est abîmé : ses pixels sont illisibles."); }
  const ligne = largeur * n;
  if (brut.length < (ligne + 1) * hauteur) throw new ErreurOutil("Ce PNG est incomplet.");
  const px = new Uint8ClampedArray(largeur * hauteur * 4);
  let avant = new Uint8Array(ligne), ici = new Uint8Array(ligne), p = 0, s = 0;
  for (let y = 0; y < hauteur; y++) {
    const f = brut[p++];
    for (let x = 0; x < ligne; x++) {
      const g = x >= n ? ici[x - n] : 0, h = avant[x], d = x >= n ? avant[x - n] : 0;
      let a = 0;
      if (f === 1) a = g; else if (f === 2) a = h; else if (f === 3) a = (g + h) >> 1;
      else if (f === 4) { const q = g + h - d, A = Math.abs(q - g), B = Math.abs(q - h), C = Math.abs(q - d); a = A <= B && A <= C ? g : B <= C ? h : d; }
      ici[x] = brut[p++] + a;
    }
    for (let x = 0; x < ligne; x += n) { px[s++] = ici[x]; px[s++] = ici[x + 1]; px[s++] = ici[x + 2]; px[s++] = n === 4 ? ici[x + 3] : 255; }
    [avant, ici] = [ici, avant];
  }
  if (trns && n === 3) for (let i = 0; i < px.length; i += 4) if (px[i] === trns[1] && px[i + 1] === trns[3] && px[i + 2] === trns[5]) px[i + 3] = 0;
  return { largeur, hauteur, pixels: px };
}

function morceau(type, donnees) {
  const o = new Uint8Array(12 + donnees.length), v = new DataView(o.buffer);
  v.setUint32(0, donnees.length);
  for (let i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i);
  o.set(donnees, 8);
  v.setUint32(8 + donnees.length, crc32(o.subarray(4, 8 + donnees.length)));
  return o;
}
export async function ecrirePng({ largeur, hauteur, pixels }) {
  let opaque = true;
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] !== 255) { opaque = false; break; }
  const n = opaque ? 3 : 4, ligne = largeur * n;
  const brut = new Uint8Array((ligne + 1) * hauteur), ici = new Uint8Array(ligne), avant = new Uint8Array(ligne);
  const essai = [new Uint8Array(ligne), new Uint8Array(ligne), new Uint8Array(ligne)];
  for (let y = 0; y < hauteur; y++) {
    avant.set(ici);
    for (let x = 0, s = y * largeur * 4, i = 0; x < largeur; x++, s += 4) { ici[i++] = pixels[s]; ici[i++] = pixels[s + 1]; ici[i++] = pixels[s + 2]; if (n === 4) ici[i++] = pixels[s + 3]; }
    // On garde le filtre qui donne les plus petites différences : le fichier est plus léger.
    const score = [0, 0, 0];
    for (let x = 0; x < ligne; x++) {
      const v = ici[x], g = x >= n ? ici[x - n] : 0, h = avant[x], d = x >= n ? avant[x - n] : 0;
      const q = g + h - d, A = Math.abs(q - g), B = Math.abs(q - h), C = Math.abs(q - d);
      const a = [v - g, v - h, v - (A <= B && A <= C ? g : B <= C ? h : d)];
      for (let k = 0; k < 3; k++) { const e = a[k] & 255; essai[k][x] = e; score[k] += e < 128 ? e : 256 - e; }
    }
    const k = score.indexOf(Math.min(...score)), p = y * (ligne + 1);
    brut[p] = [1, 2, 4][k];
    brut.set(essai[k], p + 1);
  }
  const tete = new Uint8Array(13), v = new DataView(tete.buffer);
  v.setUint32(0, largeur); v.setUint32(4, hauteur); tete.set([8, n === 4 ? 6 : 2, 0, 0, 0], 8);
  return coller(Uint8Array.from(SIGNATURE), morceau("IHDR", tete), morceau("IDAT", await passer(brut, new CompressionStream("deflate"))), morceau("IEND", new Uint8Array(0)));
}
