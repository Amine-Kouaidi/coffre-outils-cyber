// Essaie le vrai site dans Chrome, ouvert par file:// comme avec un double-clic.
// Usage : npm run test:page   (CHROME=/chemin/vers/chrome si besoin, CAPTURES=1 pour garder des images)
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { chromium } from "playwright-core";
import { FICHIERS } from "../src/coeur/defis-fichiers.gen.js";
import { DEFIS } from "../src/coeur/defis.js";
import { TEXTES } from "../src/coeur/defis-donnees.gen.js";

const site = new URL("../index.html", import.meta.url).href, dossier = mkdtempSync(tmpdir() + "/coffre-"), captures = new URL("../captures/", import.meta.url).pathname;
if (process.env.CAPTURES) mkdirSync(captures, { recursive: true });
const poser = (nom, o) => { writeFileSync(`${dossier}/${nom}`, o); return `${dossier}/${nom}`; };
const f = Object.fromEntries(Object.entries(FICHIERS).map(([n, [, b]]) => [n, poser(n, Buffer.from(b, "base64"))]));
const navigateur = await chromium.launch({ executablePath: process.env.CHROME || undefined, channel: process.env.CHROME ? undefined : "chrome", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const soucis = [], requetes = [];
async function nouvelle(options = {}) {
  const c = await navigateur.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: "reduce", acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"], ...options }), p = await c.newPage();
  p.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/GL Driver|WebGL|GPU stall/.test(m.text())) soucis.push(m.text()); });
  p.on("pageerror", (e) => soucis.push(e.message)); p.on("request", (r) => { if (!/^(file|blob|data):/.test(r.url())) requetes.push(r.url()); }); p.on("popup", () => soucis.push("une fenêtre s'est ouverte"));
  return p;
}
const p = await nouvelle();
const aller = async (id) => { await p.evaluate((x) => { location.hash = `#/${x}`; }, id); await p.waitForSelector(`[data-page="${id.split("/")[0]}"]`); await p.waitForTimeout(60); };
const photo = async (nom, fullPage = true) => { if (process.env.CAPTURES) await p.screenshot({ path: `${captures}${nom}.png`, fullPage }); };
const donner = (chemin, i = 0) => p.locator(".depot-bloc input[type=file]:visible, .depot-bloc:visible input[type=file]").nth(i).setInputFiles(chemin);
const voir = (t) => p.getByText(t).first().waitFor({ timeout: 20000 });
const prendre = async (nom) => { const [d] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: nom }).click()]); const c = `${dossier}/${d.suggestedFilename()}`; await d.saveAs(c); return c; };
let nb = 0;
const essai = async (nom, fn) => { try { await fn(); nb++; console.log("ok   ", nom); } catch (e) { console.log("RATÉ ", nom, "\n      ", e.message.split("\n").slice(0, 6).join("\n       ")); process.exitCode = 1; if (process.env.CAPTURES) await p.screenshot({ path: `${captures}rate-${nom.slice(0, 20)}.png` }); } };

await p.goto(site); await p.waitForSelector(".casier");
await essai("tableau de bord : 10 casiers, menu complet, favoris gardés", async () => {
  assert.equal(await p.locator(".casier").count(), 10); assert.equal(await p.locator(".menu-lien").count(), 13);
  await p.getByRole("button", { name: "Mettre Hash Lab en favori" }).click(); await p.reload(); await p.waitForSelector(".rang"); assert.match(await p.locator(".rang").first().innerText(), /Hash Lab/); await photo("dashboard");
});
await essai("recherche : Ctrl+K, synonymes, flèches, Entrée, Échap", async () => {
  for (const [t, id] of [["hash", "hash-lab"], ["mot de passe", "password-lab"], ["QR code", "qr-inspector"], ["JWT", "jwt-inspector"], ["chiffrement", "file-encryption"], ["empreinte", "hash-lab"], ["gps", "privacy-cleaner"], ["défi", "cyber-challenges"]]) {
    await p.keyboard.press("Control+k"); await p.keyboard.type(t); await p.keyboard.press("Enter"); await p.waitForSelector(`[data-page="${id}"]`, { timeout: 3000 }).catch(() => { throw new Error(`« ${t} » n'ouvre pas ${id}`); });
  }
  await p.keyboard.press("Control+k"); await voir("Derniers outils"); await photo("recherche", false); await p.keyboard.press("ArrowDown"); assert.equal(await p.locator("[aria-selected=true][role=option]").getAttribute("id"), "res-1"); await p.keyboard.press("Escape"); assert.equal(await p.locator("dialog[open]").count(), 0);
  await p.keyboard.press("Control+k"); await p.keyboard.type("hash bonjour"); await p.keyboard.press("Enter"); await voir(createHash("sha256").update("bonjour").digest("hex"));
  await p.keyboard.press("Control+k"); await p.keyboard.type("https://exemple.fr/a"); await p.keyboard.press("Enter"); await voir("Aucun signe trouvé dans l'adresse");
});
await essai("thèmes : les trois s'appliquent et restent", async () => {
  await aller("settings"); for (const t of ["Light", "Matrix"]) { await p.locator(".theme-carte", { hasText: t }).click(); await p.reload(); await p.waitForSelector(".theme-carte"); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), t.toLowerCase()); }
  await photo("settings-matrix"); await p.locator(".theme-carte", { hasText: "Dark" }).click();
});
await essai("mot de passe : analyse, duel, rien de gardé", async () => {
  await aller("password-lab"); await p.getByLabel("Mot de passe à tester").fill("M@rs31ll3!98"); await voir(/on y lit «\smarseille\s»/); const avant = await p.locator(".piste-tete > strong").first().innerText();
  await p.getByRole("button", { name: /bcrypt/ }).click(); assert.notEqual(await p.locator(".piste-tete > strong").first().innerText(), avant); await photo("password-lab");
  assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).includes("M@rs"));
  await p.getByRole("tab", { name: "Créer" }).click(); await p.getByLabel("Longueur").fill("24"); await p.getByLabel(/Combien/).fill("8"); await p.waitForTimeout(50); const l = await p.locator(".generes code").allInnerTexts(); assert.equal(l.length, 8); assert.ok(l.every((x) => x.length === 24) && new Set(l).size === 8);
  await p.locator(".generes .btn").first().click(); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), l[0]); await photo("generateur"); await p.getByRole("button", { name: "Phrase de passe" }).click(); assert.equal((await p.locator(".generes code").first().innerText()).split("-").length, 7);
});
await essai("lien : 8 parties, explication au survol, exemples", async () => {
  await aller("url-analyzer"); await p.getByRole("button", { name: "Adresse normale" }).click(); await p.waitForSelector(".adresse"); assert.equal(await p.locator(".adresse button").count(), 8);
  await p.locator(".adresse .r-port").hover(); await voir(/La porte d'entrée sur le serveur/); assert.equal(await p.locator("[data-page] a[href^=http]").count(), 0); await photo("url-normal");
  await p.getByLabel("Adresse à analyser").fill(TEXTES.lien); await voir("Plusieurs signes d'arnaque"); await photo("url-analyzer"); await p.getByLabel("Adresse à analyser").fill('https://a.fr/<img src=x onerror=alert(1)>?q="><script>alert(1)</script>'); await p.waitForTimeout(80); assert.equal(await p.locator("[data-page] img, [data-page] script").count(), 0);
});
await essai("empreintes : gros fichier, comparaison, avalanche", async () => {
  await aller("hash-lab"); const gros = Buffer.alloc(40e6, 7); poser("gros.bin", gros); await donner(`${dossier}/gros.bin`); for (const a of ["md5", "sha1", "sha256", "sha512"]) await voir(createHash(a).update(gros).digest("hex"));
  await p.getByLabel(/Empreinte attendue/).fill(createHash("sha256").update(gros).digest("hex").toUpperCase()); await voir("Identique en SHA-256"); await p.getByLabel(/Empreinte attendue/).fill("0".repeat(64)); await voir("Différent en SHA-256"); await photo("hash-lab");
  await p.getByRole("tab", { name: "Comparer" }).click(); await p.locator(".depot-bloc:visible input[type=file]").first().setInputFiles([f["contrat-A.txt"], f["contrat-B.txt"]]); await voir("Contenus différents"); await photo("hash-comparer"); await p.locator(".depot-bloc:visible input[type=file]").nth(1).setInputFiles(f["contrat-A.txt"]); await p.locator(".bandeau", { hasText: "Même contenu" }).waitFor();
  await p.getByRole("tab", { name: "avalanche" }).click(); assert.ok((await p.locator(".avalanche .diff").count()) > 80); await photo("hash-avalanche"); await p.getByLabel("Texte 2").fill("Bonjour, je paie 100 euros."); await p.waitForFunction(() => !document.querySelector(".avalanche .diff"));
});
await essai("chiffrement : fichier, téléchargement, réouverture, mauvais mot de passe", async () => {
  await aller("file-encryption"); await donner(f["carte-postale.png"]); await p.getByLabel("Mot de passe", { exact: true }).fill("cactus-volcan-9"); await p.getByLabel("Confirmez").fill("cactus-volcan-8"); await voir("Les deux mots de passe sont différents."); assert.ok(await p.getByRole("button", { name: "Chiffrer le fichier" }).isDisabled());
  await p.getByLabel("Confirmez").fill("cactus-volcan-9"); await p.getByRole("button", { name: "Chiffrer le fichier" }).click(); await voir("Fichier chiffré"); await voir("Argon2id"); await photo("file-encryption"); const c = await prendre("Télécharger le fichier chiffré"); assert.equal(readFileSync(c).subarray(0, 8).toString(), "COFFREv1");
  await p.getByRole("tab", { name: "Déchiffrer" }).click(); await donner(c); await p.getByLabel("Mot de passe du fichier").fill("mauvais-mdp"); await p.getByRole("button", { name: "Déchiffrer le fichier" }).click(); await voir(/Mot de passe incorrect, ou fichier modifié/);
  await p.getByLabel("Mot de passe du fichier").fill("cactus-volcan-9"); await p.getByRole("button", { name: "Déchiffrer le fichier" }).click(); await voir("Fichier retrouvé, intact"); assert.deepEqual(readFileSync(await prendre("Télécharger")), readFileSync(f["carte-postale.png"])); await donner(f["photo.jpg"]); await voir(/n'a pas été chiffré ici/);
});
await essai("image : message caché, protégé, relu ; JPEG et faux fichier", async () => {
  await aller("steganography-lab"); await donner(f["photo.jpg"]); await voir(/disponibles/); await p.getByLabel("Message", { exact: true }).fill("Rendez-vous à 18 h 🔐"); await p.getByLabel(/facultatif/).fill("ouvre-toi"); await p.getByRole("button", { name: "Cacher le message" }).click(); await voir("Message caché et relu avec succès"); await p.getByRole("button", { name: "Voir les derniers bits" }).click(); await voir("Derniers bits, après"); await p.waitForTimeout(200); await photo("steganography-lab"); const im = await prendre("Télécharger l'image");
  await p.getByRole("tab", { name: "Retrouver" }).click(); await donner(im); await voir("Message protégé"); await p.getByLabel("Mot de passe du message").fill("faux-mdp-1"); await p.getByRole("button", { name: "Ouvrir le message" }).click(); await voir("Mot de passe incorrect."); await p.getByLabel("Mot de passe du message").fill("ouvre-toi"); await p.getByRole("button", { name: "Ouvrir le message" }).click(); await voir("Rendez-vous à 18 h 🔐");
  await donner(f["photo.jpg"]); await voir(/Aucun message de ce coffre/); await donner(poser("faux.png", "pas une image")); await voir(/n'est pas une image/);
});
await essai("photo : GPS vu, nettoyée, relue vide", async () => {
  await aller("privacy-cleaner"); await donner(f["photo.jpg"]); await voir("Lieu exact de la photo"); await voir("MERIDIEN"); await photo("privacy-avant"); await p.getByRole("button", { name: "Supprimer les métadonnées" }).click(); await voir("Photo nettoyée"); await photo("privacy-cleaner"); const c = await prendre("Télécharger la photo propre"), t = readFileSync(c).toString("latin1"); assert.ok(!/MERIDIEN|Exif|Camille/.test(t)); await donner(c); await voir("Aucune métadonnée trouvée"); await donner(poser("x.jpg", "faux")); await voir(/pas une image reconnue/);
});
await essai("QR : lu, jamais ouvert, collé au clavier", async () => {
  await aller("qr-inspector"); await donner(f["borne-parking.png"]); await voir("Risque élevé"); await voir("Adresse IP au lieu d'un nom"); await photo("qr-inspector"); await donner(f["carte-postale.png"]); await voir(/Aucun QR code trouvé/);
  await p.evaluate((b) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], "capture.png", { type: "image/png" })); document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true })); }, FICHIERS["borne-parking.png"][1]); await voir("capture.png");
});
await essai("codes anciens : roue, 26 essais, tableau animé", async () => {
  await aller("classical-crypto-lab"); await p.getByLabel("Texte", { exact: true }).first().fill(TEXTES.cesar); assert.equal(await p.locator(".force-brute li").count(), 26); await p.locator(".probable button").click(); await voir(/Apportez la lanterne/); assert.equal(await p.locator(".roue").getAttribute("aria-valuenow"), "19"); await photo("cesar"); await p.locator(".roue").focus(); await p.keyboard.press("ArrowRight"); assert.equal(await p.locator(".roue").getAttribute("aria-valuenow"), "20");
  await p.getByRole("tab", { name: "Vigenère" }).click(); await p.getByRole("button", { name: "Lettre d'après" }).click(); assert.match(await p.locator(".calcul").innerText(), /Colonne\s*T.*ligne\s*I.*on lit\s*B/s); assert.equal(await p.locator(".croix").innerText(), "B"); await photo("vigenere");
});
await essai("JWT : trois parties, jamais « valide »", async () => {
  await aller("jwt-inspector"); await p.getByLabel("Jeton JWT").fill(TEXTES.jeton); await voir("tulipe-42"); await voir("8 h"); assert.doesNotMatch(await p.locator("[data-page]").innerText(), /\bvalide\b/i); await photo("jwt-inspector"); assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes("eyJ")); await p.getByLabel("Jeton JWT").fill("n'importe quoi"); await voir("Ce n'est pas un JWT lisible"); await aller("dashboard"); await aller("jwt-inspector"); assert.equal(await p.getByLabel("Jeton JWT").inputValue(), "");
});
await essai("encodeur : les deux sens", async () => { await aller("encoder"); await p.getByLabel("Texte normal").fill("Été"); assert.equal(await p.getByLabel("Texte encodé").inputValue(), "w4l0w6k="); await p.getByLabel("Texte encodé").fill("Qm9uam91cg=="); assert.equal(await p.getByLabel("Texte normal").inputValue(), "Bonjour"); await photo("encoder"); });
await essai("défis : les 10 se jouent dans la page, XP, badges, indices", async () => {
  await aller("cyber-challenges/mdp"); await p.getByRole("button", { name: /Débloquer/ }).click(); await voir("40 XP"); await p.locator("#rep-mdp-0").fill("paris"); await p.getByRole("button", { name: "Valider" }).click(); await voir(/Ce n'est pas ça/); await photo("defi"); await p.getByRole("button", { name: "Ouvrir Password Lab" }).click(); await voir(/marseille/); await p.getByRole("button", { name: "Donner ma réponse" }).click(); await p.waitForSelector("#rep-mdp-0");
  const B = createHash("sha256").update(readFileSync(f["contrat-B.txt"])).digest("hex").slice(0, 8), R = { mdp: ["Marseille"], lien: ["support-client.xyz", "email"], empreinte: [B, "b"], image: ["Horizon"], qr: ["203.0.113.42", "https://collecte-cartes.example/etape2"], cesar: ["une lanterne", "19"], vigenere: ["cobalt", "793"], jeton: ["tulipe-42", "8 heures"], fichier: ["Un hibou", "Non"], final: ["La curiosité"] };
  for (const d of DEFIS) { await aller(`cyber-challenges/${d.id}`); await p.waitForSelector(`#rep-${d.id}-0`); for (const [i, t] of R[d.id].entries()) await p.locator(`#rep-${d.id}-${i}`).fill(t); await p.getByRole("button", { name: "Valider" }).click(); await voir(/Défi réussi/); }
  await aller("cyber-challenges"); assert.equal(await p.locator(".defi.fini").count(), 10); assert.equal(await p.locator(".badges .ok").count(), 11); await voir("Gardien du coffre"); await photo("cyber-challenges"); await p.reload(); await p.waitForSelector(".defi.fini");
});
await essai("défis : chaque bouton ouvre l'outil avec le bon fichier", async () => {
  for (const [id, t] of [["lien", "Plusieurs signes d'arnaque"], ["empreinte", "Contenus différents"], ["image", "HORIZON"], ["qr", "Risque élevé"], ["cesar", /Apportez la lanterne/], ["jeton", "tulipe-42"], ["fichier", "carnet.coffre"], ["final", "MERIDIEN"]]) { await aller(`cyber-challenges/${id}`); await p.locator(".panneau .btn.principal").first().click(); await voir(t).catch(() => { throw new Error(`défi ${id} : « ${t} » introuvable`); }); await p.waitForSelector(".bande-retour"); }
});
await essai("dépôt sur l'accueil : le bon outil est proposé", async () => { await aller("dashboard"); await p.locator(".accueil input[type=file]").setInputFiles(f["photo.jpg"]); await p.getByRole("button", { name: /photo révèle/ }).click(); await voir("Lieu exact de la photo"); });
await essai("réglages : effacer la progression", async () => { await aller("settings"); await p.locator(".donnees li", { hasText: "Défis" }).getByRole("button").click(); await aller("cyber-challenges"); assert.equal(await p.locator(".defi.fini").count(), 0); });
await essai("téléphone, tablette et 3 thèmes : rien ne déborde", async () => {
  for (const [w, hh] of [[360, 740], [820, 1100], [1920, 1080]]) for (const t of ["dark", "light", "matrix"]) { await p.setViewportSize({ width: w, height: hh }); await p.evaluate((x) => { document.documentElement.dataset.theme = x; }, t); for (const id of ["dashboard", "password-lab", "url-analyzer", "hash-lab", "file-encryption", "steganography-lab", "privacy-cleaner", "qr-inspector", "classical-crypto-lab", "jwt-inspector", "encoder", "cyber-challenges", "cyber-challenges/final", "settings"]) { await aller(id); if (id === "password-lab") { await p.getByLabel("Mot de passe à tester").fill("Azerty2024!soleil"); await p.waitForSelector(".piste"); } if (id === "url-analyzer") await p.getByLabel("Adresse à analyser").fill(TEXTES.lien); if (id === "jwt-inspector") await p.getByLabel("Jeton JWT").fill(TEXTES.jeton); await p.waitForTimeout(40); const d = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert.ok(d <= 0, `${id} en ${w} px (${t}) déborde de ${d} px`); const dedans = await p.evaluate(() => [...document.querySelectorAll('.panneau')].flatMap((x) => { const r = x.getBoundingClientRect().right; return [...x.querySelectorAll('.btn, .sortie, .fichiers li, .champ, .alerte, .bandeau, .mesures')].filter((y) => y.offsetParent && !y.closest('.tableau, .tabula') && y.getBoundingClientRect().right > r + 1).map((y) => y.className); })); assert.deepEqual(dedans, [], `${id} en ${w} px : un élément sort de son cadre`); if ((w === 360 && t === "dark") || (w === 1920 && t !== "dark")) await photo(`${w}-${t}-${id.replace("/", "-")}`); } }
  await p.setViewportSize({ width: 360, height: 740 }); await aller("dashboard"); await p.getByRole("button", { name: "Ouvrir le menu" }).click(); await p.locator(".menu-lien", { hasText: "Hash Lab" }).click(); await p.waitForSelector('[data-page="hash-lab"]'); await p.setViewportSize({ width: 1366, height: 900 });
});
await essai("porte 3D : s'ouvre une fois par session, se passe, et finit sur le tableau de bord", async () => {
  const q = await nouvelle({ reducedMotion: "no-preference", viewport: { width: 640, height: 400 } }); await q.goto(site); await q.waitForSelector("#porte canvas", { timeout: 20000 }); await q.waitForFunction(() => document.getElementById("porte").hidden, null, { timeout: 90000 }); assert.equal(await q.locator("#porte canvas").count(), 0);
  await q.reload(); await q.waitForSelector(".casier"); assert.ok(await q.locator("#porte").isHidden()); await q.context().close();
  const r = await nouvelle({ reducedMotion: "no-preference", viewport: { width: 640, height: 400 } }); await r.goto(site); await r.waitForSelector(".passer"); await r.keyboard.press("Escape"); await r.waitForFunction(() => document.getElementById("porte").hidden, null, { timeout: 5000 }); await r.locator(".casier-lien").first().click(); await r.waitForSelector('[data-page="password-lab"]'); await r.context().close();
});
await essai("aucune erreur dans la console, aucune requête vers Internet", async () => { assert.deepEqual(soucis, []); assert.deepEqual(requetes, []); });
console.log(`\n${nb} essais réussis`); await navigateur.close();
