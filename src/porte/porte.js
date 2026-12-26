// La porte du coffre en 3D : tout est modélisé ici, sans image ni fichier externe.
// La scène dépend seulement du temps « t » : placer(t) dessine exactement cet instant.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, Color, Vector2, Shape, Path, CanvasTexture, RepeatWrapping,
  LatheGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, BoxGeometry, PlaneGeometry, ExtrudeGeometry, CircleGeometry,
  MeshStandardMaterial, MeshBasicMaterial, DirectionalLight, PointLight, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace, PCFShadowMap, BackSide, DoubleSide,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const DUREE = 5.6;
const CYAN = 0x00d9ff, TOUR = Math.PI * 2;
const borne = (x) => Math.min(1, Math.max(0, x));
const entre = (t, a, b) => borne((t - a) / (b - a));
const doux = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const lourd = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
let graine = 7;
const alea = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);

// Métal brossé : de fines rayures dans un seul sens.
function brosse(l, h, force, rep) {
  const c = document.createElement("canvas"); c.width = l; c.height = h;
  const x = c.getContext("2d");
  x.fillStyle = "#808080"; x.fillRect(0, 0, l, h);
  for (let i = 0; i < h * 3; i++) {
    const v = Math.round(128 + (alea() - 0.5) * force), y = alea() * h, d = alea() * l, w = l * (0.2 + alea() * 0.8);
    x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(d, y, w, 0.5 + alea()); x.fillRect(d - l, y, w, 0.5 + alea());
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4;
  return t;
}
function cadran() {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const x = c.getContext("2d");
  x.fillStyle = "#0b111c"; x.fillRect(0, 0, 512, 512); x.translate(256, 256);
  x.strokeStyle = x.fillStyle = "#e6eef8"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "600 34px sans-serif";
  for (let i = 0; i < 100; i++) { x.save(); x.rotate((i / 100) * TOUR); x.lineWidth = i % 10 ? 2.5 : 5; x.beginPath(); x.moveTo(0, -240); x.lineTo(0, i % 10 ? -218 : i % 5 ? -210 : -202); x.stroke(); if (i % 10 === 0) x.fillText(String(i), 0, -176); x.restore(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// De grands panneaux lumineux autour de la scène : c'est ce que le métal reflète.
function reflets(rendu) {
  const s = new Scene(); s.background = new Color(0x0b111b);
  const panneau = (couleur, force, l, h, x, y, z) => { const m = new Mesh(new PlaneGeometry(l, h), new MeshBasicMaterial({ color: new Color(couleur).multiplyScalar(force), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panneau(0xdfeaff, 9, 5, 1.4, -3, 7, 5); panneau(0xffffff, 5, 1.2, 7, 8, 2, 4); panneau(0x7fb6ff, 3.5, 1, 6, -8, 0, 4);
  panneau(0x3878ff, 2, 8, 0.8, 0, -7, 4); panneau(0xffe9cf, 2.4, 3, 0.6, 4, 6, 7); panneau(0x8fa3bf, 0.75, 26, 9, 0, 3, 13); panneau(0x33435c, 0.7, 26, 9, 0, -6, 13);
  const g = new PMREMGenerator(rendu), r = g.fromScene(s, 0.03).texture; g.dispose();
  return r;
}

export function creerPorte(conteneur, { simple = false } = {}) {
  const rendu = new WebGLRenderer({ antialias: !simple, powerPreference: "high-performance" });
  rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, simple ? 1.25 : 1.75));
  rendu.toneMapping = ACESFilmicToneMapping; rendu.toneMappingExposure = 1.05; rendu.outputColorSpace = SRGBColorSpace;
  rendu.shadowMap.enabled = !simple; rendu.shadowMap.type = PCFShadowMap;
  conteneur.append(rendu.domElement);
  const scene = new Scene(); scene.background = new Color(0x04060a); scene.environment = reflets(rendu); scene.environmentIntensity = 1.15;
  const camera = new PerspectiveCamera(38, 1, 0.1, 60), S = simple ? 48 : 128;

  const rond = brosse(512, 256, 90, [1, 3]), plat = brosse(512, 512, 60, [0.35, 0.35]);
  const metal = (couleur, rugosite, extra = {}) => new MeshStandardMaterial({ color: couleur, metalness: 0.92, roughness: rugosite, ...extra });
  const acier = metal(0x9fabbc, 0.42, { roughnessMap: rond, bumpMap: rond, bumpScale: 0.6 }), acierSombre = metal(0x4b5768, 0.5, { roughnessMap: rond, bumpMap: rond, bumpScale: 0.5 });
  const mur = metal(0x2b3546, 0.62, { roughnessMap: plat, bumpMap: plat, bumpScale: 0.8 }), chrome = metal(0xe3eaf4, 0.13), boulon = metal(0x7c899b, 0.34), noir = metal(0x141b27, 0.55);
  const lueur = new MeshBasicMaterial({ color: CYAN });

  const poser = (parent, geo, mat, x = 0, y = 0, z = 0, ombre = true) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = ombre && !simple; parent.add(m); return m; };
  // Pièce tournée comme sur un tour : on donne le profil [rayon, profondeur].
  const tournee = (parent, profil, mat, dos = false) => { const m = poser(parent, new LatheGeometry((dos ? profil : [...profil].reverse()).map(([r, z]) => new Vector2(r, z)), S), mat); m.rotation.x = Math.PI / 2; return m; };
  const couronne = (parent, geo, mat, n, rayon, z, depart = 0) => {
    const im = new InstancedMesh(geo, mat, n), o = new Object3D();
    for (let i = 0; i < n; i++) { const a = depart + (i / n) * TOUR; o.position.set(Math.cos(a) * rayon, Math.sin(a) * rayon, z); o.rotation.set(Math.PI / 2, 0, 0); o.rotation.order = "ZXY"; o.rotation.z = a; o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    im.castShadow = im.receiveShadow = !simple; parent.add(im); return im;
  };

  // ---------- Le mur et son cadre ----------
  const forme = new Shape(); forme.moveTo(-14, -9); forme.lineTo(14, -9); forme.lineTo(14, 9); forme.lineTo(-14, 9); forme.closePath();
  forme.holes.push(new Path().absarc(0, 0, 2.3, 0, TOUR, true));
  poser(scene, new ExtrudeGeometry(forme, { depth: 0.5, bevelEnabled: false, curveSegments: S }), mur, 0, 0, -0.62);
  tournee(scene, [[2.2, -0.9], [2.2, -0.05], [2.26, 0.02], [2.5, 0.02], [2.54, -0.02], [2.6, -0.02], [2.64, 0.03], [2.86, 0.03], [2.93, -0.04], [2.93, -0.2]], acierSombre);
  couronne(scene, new CylinderGeometry(0.062, 0.07, 0.07, 6), boulon, 36, 2.75, 0.06, 0.087);
  const anneau = poser(scene, new TorusGeometry(2.57, 0.012, 8, S * 2), lueur, 0, 0, -0.005, false);
  // Panneaux du mur, avec leurs rivets
  const rivet = new CylinderGeometry(0.035, 0.04, 0.03, 12), rivets = new InstancedMesh(rivet, boulon, 200), o = new Object3D(); let nr = 0;
  for (const s of [-1, 1]) for (const [x, l] of [[4.75, 3.1], [8.1, 3.1]]) for (const y of [-3.1, 0, 3.1]) {
    poser(scene, new RoundedBoxGeometry(l, 2.9, 0.08, 2, 0.03), mur, s * x, y, -0.1);
    for (const i of [-1, 1]) for (const j of [-1, -0.33, 0.33, 1]) { o.position.set(s * x + i * (l / 2 - 0.14), y + j * 1.31, -0.05); o.rotation.set(Math.PI / 2, 0, 0); o.updateMatrix(); rivets.setMatrixAt(nr++, o.matrix); }
  }
  rivets.count = nr; scene.add(rivets);

  // ---------- L'intérieur : un tunnel puis un mur de casiers ----------
  const tunnel = poser(scene, new CylinderGeometry(2.2, 2.2, 1.6, S, 1, true), metal(0x232d3d, 0.45, { side: BackSide }), 0, 0, -1.6); tunnel.rotation.x = Math.PI / 2;
  for (const z of [-1.2, -1.8, -2.35]) poser(scene, new TorusGeometry(2.18, 0.018, 8, S), lueur, 0, 0, z, false);
  const [nx, ny] = simple ? [9, 7] : [13, 9], casiers = new InstancedMesh(new RoundedBoxGeometry(1.02, 0.72, 0.18, 2, 0.035), metal(0x6b7a92, 0.62, { roughnessMap: plat, bumpMap: plat, bumpScale: 0.4 }), nx * ny), serrures = new InstancedMesh(new CylinderGeometry(0.045, 0.045, 0.05, 16), chrome, nx * ny), temoins = new InstancedMesh(new BoxGeometry(0.1, 0.018, 0.01), lueur, nx * ny);
  let k = 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++, k++) {
    const x = (i - (nx - 1) / 2) * 1.1, y = (j - (ny - 1) / 2) * 0.8;
    o.rotation.set(0, 0, 0); o.position.set(x, y, -6.6 + (alea() - 0.5) * 0.03); o.updateMatrix(); casiers.setMatrixAt(k, o.matrix);
    o.position.set(x - 0.34, y + 0.22, -6.5); o.updateMatrix(); temoins.setMatrixAt(k, o.matrix);
    o.position.set(x + 0.32, y, -6.5); o.rotation.set(Math.PI / 2, 0, 0); o.updateMatrix(); serrures.setMatrixAt(k, o.matrix);
  }
  scene.add(casiers, serrures, temoins);
  poser(scene, new PlaneGeometry(30, 20), noir, 0, 0, -6.72, false);
  for (const y of [-3.4, 3.4]) { const p = poser(scene, new PlaneGeometry(30, 5), metal(0x1b2433, 0.3), 0, y, -4.6, false); p.rotation.x = y > 0 ? Math.PI / 2 : -Math.PI / 2; }

  // ---------- La porte, accrochée à ses charnières ----------
  const pivot = new Group(); pivot.position.set(-2.95, 0, 0.3); scene.add(pivot);
  const porte = new Group(); porte.position.set(2.95, 0, -0.3); pivot.add(porte);
  tournee(porte, [[0, 0.46], [0.94, 0.46], [0.98, 0.42], [0.98, 0.36], [1.02, 0.33], [1.52, 0.33], [1.56, 0.37], [1.62, 0.4], [2.02, 0.4], [2.1, 0.36], [2.38, 0.18], [2.4, 0.13], [2.4, 0.06], [2.36, 0.045], [2.17, 0.045]], acier);
  tournee(porte, [[2.17, 0.05], [2.17, -0.18], [2.06, -0.2], [2.06, -0.42], [1.95, -0.44], [1.95, -0.7], [1.86, -0.76], [0, -0.76]], acierSombre);
  couronne(porte, new CylinderGeometry(0.075, 0.085, 0.09, 6), boulon, 24, 1.82, 0.44);
  couronne(porte, new CylinderGeometry(0.03, 0.03, 0.03, 12), chrome, 48, 1.27, 0.34);
  poser(porte, new TorusGeometry(1.56, 0.02, 10, S), chrome, 0, 0, 0.385); poser(porte, new TorusGeometry(0.97, 0.024, 10, S), chrome, 0, 0, 0.44);
  // Pênes : les cylindres qui bloquent la porte dans le cadre
  const N = 16, penes = new InstancedMesh(new CylinderGeometry(0.105, 0.105, 0.62, 24), chrome, N), bagues = new InstancedMesh(new CylinderGeometry(0.15, 0.15, 0.06, 24), boulon, N);
  const placerPenes = (sortie) => {
    for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * TOUR; o.rotation.set(0, 0, a - Math.PI / 2); let r = 1.72 + sortie * 0.36; o.position.set(Math.cos(a) * r, Math.sin(a) * r, -0.31); o.updateMatrix(); penes.setMatrixAt(i, o.matrix); r = 2.07; o.position.set(Math.cos(a) * r, Math.sin(a) * r, -0.31); o.updateMatrix(); bagues.setMatrixAt(i, o.matrix); }
    penes.instanceMatrix.needsUpdate = bagues.instanceMatrix.needsUpdate = true;
  };
  porte.add(penes, bagues);
  // Mécanisme visible au dos de la porte
  tournee(porte, [[0, -0.9], [0.5, -0.9], [0.55, -0.86], [0.55, -0.76]], acier, true);
  const tringles = new InstancedMesh(new BoxGeometry(0.09, 1.3, 0.05), chrome, N / 2);
  for (let i = 0; i < N / 2; i++) { const a = ((i + 0.25) / (N / 2)) * TOUR; o.rotation.set(0, 0, a - Math.PI / 2); o.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, -0.79); o.updateMatrix(); tringles.setMatrixAt(i, o.matrix); }
  porte.add(tringles);

  // Le volant
  const volant = new Group(); volant.position.set(0, -0.24, 0.46); porte.add(volant);
  tournee(volant, [[0, 0.44], [0.12, 0.43], [0.17, 0.38], [0.18, 0.3], [0.24, 0.26], [0.26, 0.1], [0.32, 0.04], [0.33, 0]], chrome);
  for (let i = 0; i < 5; i++) {
    const b = new Group(); b.rotation.z = ((i + 0.5) / 5) * TOUR; volant.add(b);
    poser(b, new CylinderGeometry(0.036, 0.046, 0.62, 20), chrome, 0, 0.46, 0.25);
    poser(b, new CylinderGeometry(0.066, 0.055, 0.2, 24), noir, 0, 0.84, 0.25); poser(b, new SphereGeometry(0.066, 24, 16), noir, 0, 0.94, 0.25);
    poser(b, new TorusGeometry(0.058, 0.012, 8, 24), chrome, 0, 0.745, 0.25).rotation.x = Math.PI / 2;
  }
  // Le cadran à combinaison
  const socle = new Group(); socle.position.set(0, 0.66, 0.4); porte.add(socle);
  tournee(socle, [[0, 0.12], [0.31, 0.12], [0.34, 0.1], [0.35, 0]], chrome);
  const roue = new Group(); roue.position.z = 0.125; socle.add(roue);
  poser(roue, new CircleGeometry(0.29, S), new MeshStandardMaterial({ map: cadran(), metalness: 0.3, roughness: 0.42 }));
  const bouton = poser(roue, new CylinderGeometry(0.085, 0.105, 0.12, 20), chrome, 0, 0, 0.06); bouton.rotation.x = Math.PI / 2;
  poser(socle, new BoxGeometry(0.018, 0.07, 0.03), lueur, 0, 0.325, 0.125, false);
  // Charnières : un axe, des anneaux fixés au mur et des bras fixés à la porte
  for (const y of [-1.25, 1.25]) {
    poser(pivot, new CylinderGeometry(0.085, 0.085, 1.0, 24), chrome, 0, y, 0);
    for (const [dy, qui] of [[-0.3, scene], [0.3, scene], [0, pivot]]) {
      const fixe = qui === scene, g = new Group(); g.position.set(fixe ? -2.95 : 0, y + dy, fixe ? 0.3 : 0); qui.add(g);
      poser(g, new CylinderGeometry(0.17, 0.17, 0.27, 32), acierSombre);
      const bras = poser(g, new RoundedBoxGeometry(fixe ? 0.85 : 1.35, 0.24, 0.14, 2, 0.03), acierSombre, fixe ? -0.45 : 0.68, 0, fixe ? -0.16 : -0.02); if (!fixe) bras.rotation.y = -0.09;
      for (const x of fixe ? [-0.45, -0.72] : [0.75, 1.05]) poser(g, new CylinderGeometry(0.045, 0.05, 0.05, 6), boulon, x, 0, fixe ? -0.07 : 0.1).rotation.x = Math.PI / 2;
    }
    for (const dy of [-0.52, 0.52]) poser(pivot, new SphereGeometry(0.1, 20, 14), chrome, 0, y + dy, 0);
  }

  // ---------- Lumières ----------
  const cle = new DirectionalLight(0xeaf2ff, 2.6); cle.position.set(-3.2, 5.5, 7); cle.castShadow = !simple;
  cle.shadow.mapSize.set(2048, 2048); Object.assign(cle.shadow.camera, { left: -6, right: 6, top: 5, bottom: -5, near: 1, far: 18 }); cle.shadow.bias = -0.0004; cle.shadow.normalBias = 0.02; cle.shadow.radius = 5;
  const dedans = new PointLight(0x35c6ff, 0, 14, 1.2); dedans.position.set(0, -1.6, -3);
  const plafond = new PointLight(0xdcecff, 0, 18, 1); plafond.position.set(0, 3, -3.2);
  scene.add(cle, dedans, plafond);

  let base = 9;
  function tailler() {
    const l = conteneur.clientWidth || innerWidth, h = conteneur.clientHeight || innerHeight;
    rendu.setSize(l, h); camera.aspect = l / h;
    const demi = Math.tan((camera.fov * Math.PI) / 360); base = Math.max(3.35 / demi, 3.3 / (demi * camera.aspect));
    camera.updateProjectionMatrix();
  }
  function placer(t) {
    // 1. le cadran cherche la combinaison  2. le volant tourne  3. les pênes rentrent  4. la porte s'ouvre  5. on entre
    roue.rotation.z = -2.6 * doux(entre(t, 0.35, 0.9)) + 4.1 * doux(entre(t, 0.9, 1.4)) - 1.1 * doux(entre(t, 1.4, 1.7));
    volant.rotation.z = -TOUR * 0.62 * lourd(entre(t, 1.55, 2.6));
    placerPenes(1 - doux(entre(t, 1.95, 2.65)));
    const ouvert = entre(t, 1.9, 2.6), allume = 0.25 + 0.75 * ouvert;
    anneau.material.color.setHex(CYAN).multiplyScalar(allume);
    pivot.position.z = 0.3 + 0.22 * doux(entre(t, 2.55, 3.0));
    pivot.rotation.y = -1.98 * lourd(entre(t, 2.75, 4.75));
    dedans.intensity = 6 * doux(entre(t, 2.6, 3.8)); plafond.intensity = 11 * doux(entre(t, 2.7, 3.9));
    const a = doux(entre(t, 3.35, DUREE)), z = base - 0.5 * doux(entre(t, 0, 3)), recul = z + (-3.4 - z) * a;
    camera.position.set(0.55 * (1 - doux(entre(t, 0, 3.2))) + 0.25 * Math.sin(a * Math.PI), 0.25 * (1 - a), recul);
    camera.lookAt(0, 0, recul - 6);
    rendu.toneMappingExposure = 1.08 * doux(entre(t, -0.35, 0.55));
    rendu.render(scene, camera);
  }

  let boucle = 0, fini = false;
  function arreter() {
    if (fini) return; fini = true; cancelAnimationFrame(boucle); removeEventListener("resize", tailler);
    scene.traverse((x) => { x.geometry?.dispose(); }); [acier, acierSombre, mur, chrome, boulon, noir, lueur].forEach((m) => m.dispose()); [rond, plat].forEach((m) => m.dispose());
    rendu.dispose(); rendu.forceContextLoss(); rendu.domElement.remove();
  }
  function lancer({ surTemps, surFin }) {
    let t = -0.1, avant = 0, lents = 0, images = 0;
    const image = (ms) => {
      if (fini) return;
      const d = avant ? (ms - avant) / 1000 : 0; avant = ms;
      t += Math.min(d, 0.08); // si l'ordinateur ralentit, l'animation attend au lieu de sauter
      if (++images > 3 && d > 0.045 && ++lents === 6) { rendu.setPixelRatio(1); rendu.shadowMap.enabled = false; scene.traverse((x) => { if (x.material) x.material.needsUpdate = true; }); }
      placer(Math.min(t, DUREE)); surTemps?.(t);
      if (t >= DUREE) return surFin();
      boucle = requestAnimationFrame(image);
    };
    boucle = requestAnimationFrame(image);
  }
  tailler(); addEventListener("resize", tailler); placerPenes(1);
  return { placer, lancer, arreter, DUREE, canvas: rendu.domElement };
}
