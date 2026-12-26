// Dessine un petit paysage (image de support pour les défis).
export function paysage(L, H, { ciel = [[14, 26, 58], [90, 110, 170], [250, 190, 140]], monts = [[70, 80, 130], [40, 50, 95], [18, 24, 52]], astre = [0.68, 0.42, 0.085], graine = 1 } = {}) {
  const px = new Uint8ClampedArray(L * H * 4);
  const melange = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const onde = (x, k) => [[1.3, 0.5], [2.9, 0.27], [6.1, 0.13], [13.7, 0.06], [31, 0.025]].reduce((s, [f, a], i) => s + a * Math.sin(x * f * 3 + graine * 7.1 * (i + 1) + k * 2.7), 0);
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    const u = x / L, v = y / H;
    let c = v < 0.45 ? melange(ciel[0], ciel[1], v / 0.45) : melange(ciel[1], ciel[2], Math.min(1, (v - 0.45) / 0.25));
    const d = Math.hypot((u - astre[0]) * (L / H), v - astre[1]);
    if (d < astre[2]) c = [255, 240, 214]; else c = melange(c, [255, 224, 180], 0.55 * Math.exp(-(d - astre[2]) * 9));
    monts.forEach((m, k) => { const h = 0.62 + k * 0.12 - 0.13 * onde(u, k); if (v > h) c = melange(m, melange(m, ciel[2], 0.3), Math.max(0, 1 - (v - h) * 7) * 0.7); });
    px.set([...c, 255], (y * L + x) * 4);
  }
  return { largeur: L, hauteur: H, pixels: px };
}
