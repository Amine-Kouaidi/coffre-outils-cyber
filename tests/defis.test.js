// On résout chaque défi comme un joueur, uniquement avec les outils du coffre.
import test from "node:test";
import assert from "node:assert/strict";
import { DEFIS, bonneReponse, niveauPour, xpGagne, NIVEAUX, BADGES } from "../src/coeur/defis.js";
import { FICHIERS } from "../src/coeur/defis-fichiers.gen.js";
import { analyserMotDePasse } from "../src/coeur/motdepasse.js";
import { analyserLien } from "../src/coeur/lien.js";
import { empreintes } from "../src/coeur/empreintes.js";
import { extraire } from "../src/coeur/stegano.js";
import { lirePng } from "../src/coeur/png.js";
import { lireQr } from "../src/coeur/qr.js";
import { forceBrute, vigenere } from "../src/coeur/classique.js";
import { lireJwt } from "../src/coeur/jwt.js";
import { chiffrer, dechiffrer } from "../src/coeur/chiffrement.js";
import { lireMetadonnees, nettoyer } from "../src/coeur/metadonnees.js";

const f = (n) => new Uint8Array(Buffer.from(FICHIERS[n][1], "base64")), d = (id) => DEFIS.find((x) => x.id === id).donnee;
const ok = async (id, ...r) => { for (const [i, t] of r.entries()) assert.ok(await bonneReponse(id, i, t), `${id} ${i} ${t}`); };

test("1 mot de passe", () => ok("mdp", analyserMotDePasse(d("mdp")).faiblesses.join().match(/on y lit « (.+?) »/)[1]));
test("2 lien", async () => { const r = analyserLien(d("lien")); await ok("lien", r.domaine, r.parametres.find((p) => p.sensible).nom); });
test("3 empreinte", async () => {
  const [a, b] = await Promise.all(["contrat-A.txt", "contrat-B.txt"].map((n) => empreintes(new Blob([f(n)]), undefined, ["SHA-256"])));
  assert.equal(a["SHA-256"], d("empreinte")); await ok("empreinte", b["SHA-256"].slice(0, 8), "B");
});
test("4 image", async () => ok("image", (await extraire(await lirePng(f("carte-postale.png")))).message.match(/est : (\w+)/)[1]));
test("5 qr", async () => { const r = analyserLien(lireQr(await lirePng(f("borne-parking.png"))).texte); await ok("qr", r.hote, new URL(r.parametres.find((p) => p.redirige).valeur).hostname); });
test("6 césar", async () => { const r = forceBrute(d("cesar")).find((x) => x.probable); await ok("cesar", r.texte.match(/la (\w+)/)[1], String(r.decalage)); });
test("7 vigenère", async () => {
  const debut = vigenere(d("vigenere"), "LECODEDELAPORTE", -1).texte.replace(/[^A-Z]/g, "").slice(0, 15), cle = debut.slice(0, 6);
  assert.equal(debut, (cle + cle + cle).slice(0, 15));
  assert.match(vigenere(d("vigenere"), cle, -1).texte, /SEPT NEUF TROIS/); await ok("vigenere", cle, "793");
});
test("8 jeton", async () => { const j = lireJwt(d("jeton")); assert.ok(j.sensibles.some((s) => s.chemin === "mot_de_passe_provisoire")); await ok("jeton", j.contenu.mot_de_passe_provisoire, `${(j.dates.exp - j.dates.iat) / 36e5}`); });
test("9 fichier", async () => {
  const r = await dechiffrer(new Blob([f("carnet.coffre")]), d("fichier")), t = await r.blob.text();
  const [a, b] = await Promise.all([0, 1].map(async () => (await empreintes((await chiffrer(r.blob, r, d("fichier"))).blob, undefined, ["MD5"])).MD5));
  await ok("fichier", t.match(/Un (\w+) le garde/)[1], a === b ? "oui" : "non");
});
test("10 épreuve finale, et la photo se nettoie vraiment", async () => {
  const m = await lireMetadonnees(f("photo.jpg")), v = (n) => m.infos.find((i) => i.nom === n).valeur;
  assert.ok(Math.abs(m.gps.latitude - 69.65) < 0.001);
  const mots = forceBrute(v("Description")).find((x) => x.probable).texte.match(/: (\w+) (\w+)$/);
  const carte = await lirePng(new Uint8Array(await (await dechiffrer(new Blob([f("scelle.coffre")]), `${mots[1]}-${mots[2]}`)).blob.arrayBuffer()));
  assert.match((await extraire(carte)).message, /modèle de l'appareil/);
  await ok("final", vigenere(lireQr(carte).texte, v("Modèle"), -1).texte.split(" ").at(-1));
  const n = await nettoyer(f("photo.jpg"));
  assert.equal((await lireMetadonnees(n.octets)).infos.length, 0); assert.ok(n.retires.some((r) => r.nom === "EXIF"));
});
test("les mauvaises réponses sont refusées, l'XP et les niveaux sont cohérents", async () => {
  for (const x of DEFIS) for (let q = 0; q < x.questions.length; q++) for (const t of ["", " ", "x", "0"]) assert.equal(await bonneReponse(x.id, q, t), false);
  assert.equal(DEFIS.length, 10);
  assert.ok(DEFIS.reduce((s, x) => s + x.xp, 0) >= NIVEAUX.at(-1)[0]);
  assert.equal(niveauPour(0).numero, 1); assert.equal(niveauPour(99).numero, 1); assert.equal(niveauPour(100).numero, 2); assert.equal(niveauPour(5000).part, 1);
  assert.equal(xpGagne(DEFIS[0], 0), 50); assert.equal(xpGagne(DEFIS[0], 9), 20);
  assert.ok(BADGES.every((b) => typeof b.ok({ actions: {}, defis: {} }) === "boolean"));
});
