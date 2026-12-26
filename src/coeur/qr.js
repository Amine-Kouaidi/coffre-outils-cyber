// Lit un QR code dans des pixels, puis dit ce qu'il contient. Rien n'est jamais ouvert.
import jsQR from "jsqr";
import { ErreurOutil } from "./octets.js";

// Réduit ou agrandit l'image sans flou : jsQR lit mieux certaines tailles que d'autres.
function redimensionner({ largeur, hauteur, pixels }, k) {
  const L = Math.max(1, Math.round(largeur * k)), H = Math.max(1, Math.round(hauteur * k)), px = new Uint8ClampedArray(L * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    const x0 = Math.floor(x / k), y0 = Math.floor(y / k), x1 = Math.max(x0 + 1, Math.min(largeur, Math.floor((x + 1) / k))), y1 = Math.max(y0 + 1, Math.min(hauteur, Math.floor((y + 1) / k)));
    let r = 0, v = 0, b = 0, n = 0;
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const p = (Math.min(j, hauteur - 1) * largeur + Math.min(i, largeur - 1)) * 4, a = pixels[p + 3] / 255; r += pixels[p] * a + 255 * (1 - a); v += pixels[p + 1] * a + 255 * (1 - a); b += pixels[p + 2] * a + 255 * (1 - a); n++; }
    const q = (y * L + x) * 4; px[q] = r / n; px[q + 1] = v / n; px[q + 2] = b / n; px[q + 3] = 255;
  }
  return { largeur: L, hauteur: H, pixels: px };
}
export function lireQr(image) {
  const grand = Math.max(image.largeur, image.hauteur), vus = new Set();
  for (const cote of [Math.min(grand, 1000), 600, 1600, 350, 2400]) {
    const k = Math.min(cote / grand, 4);
    const cle = k.toFixed(3);
    if (vus.has(cle)) continue;
    vus.add(cle);
    const im = redimensionner(image, k), r = jsQR(im.pixels, im.largeur, im.hauteur, { inversionAttempts: "attemptBoth" });
    if (r && (r.data || r.binaryData.length)) {
      const l = r.location, c = (p) => ({ x: p.x / k / image.largeur, y: p.y / k / image.hauteur });
      return { texte: r.data, version: r.version, octets: r.binaryData.length, coins: [l.topLeftCorner, l.topRightCorner, l.bottomRightCorner, l.bottomLeftCorner].map(c) };
    }
  }
  throw new ErreurOutil("Aucun QR code trouvé. Essayez une image plus nette, bien droite et avec un bord blanc autour.");
}
