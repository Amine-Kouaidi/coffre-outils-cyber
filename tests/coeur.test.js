// Tests du moteur : on compare à des valeurs connues, jamais à nos propres résultats.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { PNG } from "pngjs";
import qrcode from "qrcode-generator";
import { analyserMotDePasse } from "../src/coeur/motdepasse.js";
import { genererMotDePasse, genererPhrase, CLASSES } from "../src/coeur/generateur.js";
import { analyserLien } from "../src/coeur/lien.js";
import { empreintes } from "../src/coeur/empreintes.js";
import { comparerBits, reconnaitre } from "../src/coeur/algos.js";
import { chiffrer, dechiffrer, ENTETE, BLOC } from "../src/coeur/chiffrement.js";
import { cacher, extraire } from "../src/coeur/stegano.js";
import { capacite } from "../src/coeur/capacite.js";
import { ecrirePng, lirePng, crc32 } from "../src/coeur/png.js";
import { lireQr } from "../src/coeur/qr.js";
import { typeQr } from "../src/coeur/qr-type.js";
import { cesar, forceBrute, vigenere } from "../src/coeur/classique.js";
import { lireJwt } from "../src/coeur/jwt.js";
import { ENCODAGES } from "../src/coeur/encodage.js";
import { lireMetadonnees, nettoyer } from "../src/coeur/metadonnees.js";
import { versOctets, coller } from "../src/coeur/octets.js";

const octets = async (b) => new Uint8Array(await b.arrayBuffer());
const image = (L, H, alpha = () => 255) => {
  const pixels = new Uint8ClampedArray(L * H * 4);
  for (let i = 0; i < L * H; i++) pixels.set([(i * 7) & 255, (i * 13) >> 3, (i ^ (i >> 5)) & 255, alpha(i)], i * 4);
  return { largeur: L, hauteur: H, pixels };
};

// ---------- Mots de passe ----------
test("mot de passe : un mot connu est faible, même maquillé", () => {
  for (const m of ["soleil", "Azerty2024!", "M@rs31ll3!98", "123456", "aaaaaaaaaaaa", "password123"]) assert.ok(analyserMotDePasse(m).bits < 35, m);
});
test("mot de passe : un tirage au hasard garde presque toute son entropie", () => {
  for (let i = 0; i < 30; i++) {
    const g = genererMotDePasse({ longueur: 20 }), a = analyserMotDePasse(g.texte);
    assert.ok(a.bits > g.bits - 35 && a.bits <= a.bitsTheoriques + 0.01, `${g.texte} ${a.bits}`);
  }
});
test("mot de passe : une phrase de passe est reconnue comme des mots", () => {
  const r = analyserMotDePasse("Tulipe42-renard-cactus-volcan-piano-sirop-yaourt");
  assert.ok(r.morceaux.filter((m) => m.type === "mot").length >= 6);
  assert.ok(r.bits < 140);
});
test("générateur : respecte les familles, la longueur et les ambigus", () => {
  for (let i = 0; i < 200; i++) {
    const { texte } = genererMotDePasse({ longueur: 8, sansAmbigus: true });
    assert.equal(texte.length, 8);
    assert.doesNotMatch(texte, /[lI1|O0o]/);
    for (const f of Object.values(CLASSES)) assert.ok([...texte].some((c) => f.includes(c)));
  }
  assert.match(genererMotDePasse({ longueur: 30, minuscules: false, majuscules: false, symboles: false }).texte, /^\d{30}$/);
  assert.throws(() => genererMotDePasse({ minuscules: false, majuscules: false, chiffres: false, symboles: false }));
  assert.equal(genererPhrase(6).texte.split("-").length, 6);
});

// ---------- Liens ----------
const parties = (u) => Object.fromEntries(analyserLien(u).parties.map((p) => [p.role, p.texte]));
test("lien : chaque partie est à sa place", () => {
  assert.deepEqual(parties("https://www.exemple.com:443/connexion?id=42#profil"), { protocole: "https://", sousdomaine: "www.", domaine: "exemple", extension: ".com", port: ":443", chemin: "/connexion", parametres: "?id=42", fragment: "#profil" });
  assert.equal(parties("https://a.b.exemple.co.uk/").extension, ".co.uk");
});
test("lien : les morceaux recollés redonnent le lien écrit", () => {
  for (const u of ["https://www.exemple.com:443/connexion?id=42#profil", "exemple.fr:8080/x", "https://user:pw@site.fr/a?b=c", "http://192.168.1.1/admin"]) assert.equal(analyserLien(u).parties.map((p) => p.texte).join(""), u);
});
test("lien : les pièges connus sont vus", () => {
  for (const u of ["https://paypa1.com", "https://google.com@evil.xyz/a", "https://\u0430pple.com", "javascript:alert(1)", "https://discrod.com", "https://www.paypal.com-verification.support-client.xyz/connexion", "http://203.0.113.42/banque"]) assert.equal(analyserLien(u).niveau, "eleve", u);
  assert.ok(analyserLien("http://3232235777/").signals.some((s) => s.titre === "Adresse déguisée"));
  assert.ok(analyserLien("https://a.fr/?token=abc&next=https://b.com").signals.length >= 2);
});
test("lien : pas de fausse alerte sur de vrais sites", () => {
  for (const u of ["https://pineapple.com", "https://groupe.com", "https://www.credit-agricole.fr/", "https://impots.gouv.fr", "https://fr.wikipedia.org/wiki/Chat", "https://github.com/x", "https://user.github.io/p", "https://www.amazon.fr/dp/B0"]) assert.equal(analyserLien(u).niveau, "aucun", u);
});
test("lien : jamais le mot « sûr », et les adresses cassées sont refusées", () => {
  assert.doesNotMatch(JSON.stringify(analyserLien("https://exemple.fr")), /\bsûr\b|sans danger/i);
  for (const u of ["coucou", "http://", "https://exa mple.fr", "http://[::1"]) assert.ok(analyserLien(u).erreur, u);
});

// ---------- Empreintes ----------
test("empreintes : identiques à celles de Node, même au-delà d'un bloc", async () => {
  for (const n of [0, 3, 5 * 1024 * 1024 + 7]) {
    const o = new Uint8Array(n).map((_, i) => i * 31), r = await empreintes(new Blob([o]));
    for (const [nom, node] of [["MD5", "md5"], ["SHA-1", "sha1"], ["SHA-256", "sha256"], ["SHA-512", "sha512"]]) assert.equal(r[nom], createHash(node).update(o).digest("hex"));
  }
});
test("empreintes : une lettre change environ la moitié des bits", async () => {
  const [a, b] = await Promise.all(["Bonjour", "bonjour"].map((t) => empreintes(new Blob([t]), undefined, ["SHA-256"])));
  const d = comparerBits(a["SHA-256"], b["SHA-256"]);
  assert.equal(d.total, 256);
  assert.ok(d.differents > 90 && d.differents < 166);
});
test("empreintes : le type est reconnu à la longueur", () => {
  assert.equal(reconnaitre("d41d8cd98f00b204e9800998ecf8427e  fichier.txt").nom, "MD5");
  assert.equal(reconnaitre("SHA256: " + "a".repeat(64)).nom, "SHA-256");
  assert.equal(reconnaitre("bonjour"), null);
});

// ---------- Chiffrement ----------
const refuse = (p, code) => assert.rejects(p, (e) => e.code === code);
test("chiffrement : aller-retour, nom compris, sur plusieurs blocs", async () => {
  for (const n of [0, 1, BLOC - 40, 2 * BLOC + 123]) {
    const o = new Uint8Array(n).map((_, i) => i * 17), c = await chiffrer(new Blob([o]), { nom: "été.pdf", type: "application/pdf" }, "motdepasse-test");
    assert.equal(c.methode, "Argon2id");
    const d = await dechiffrer(c.blob, "motdepasse-test");
    assert.equal(d.nom, "été.pdf");
    assert.deepEqual(await octets(d.blob), o);
  }
});
test("chiffrement : le contenu et le nom n'apparaissent pas en clair", async () => {
  const c = await octets((await chiffrer(new Blob(["SECRET-VISIBLE"]), { nom: "plan-secret.txt" }, "motdepasse-test")).blob), t = Buffer.from(c).toString("latin1");
  assert.ok(!t.includes("SECRET-VISIBLE") && !t.includes("plan-secret"));
});
test("chiffrement : deux fois le même fichier donne deux résultats différents", async () => {
  const f = () => chiffrer(new Blob(["a"]), {}, "motdepasse-test").then((c) => octets(c.blob));
  assert.notDeepEqual(await f(), await f());
});
test("chiffrement : mauvais mot de passe, fichier modifié, coupé ou mélangé : refusé", async () => {
  const o = await octets((await chiffrer(new Blob([new Uint8Array(3 * BLOC)]), {}, "motdepasse-test")).blob), d = (x, m = "motdepasse-test") => dechiffrer(new Blob([x]), m);
  await refuse(d(o, "autre-mot-de-passe"), "mdp");
  const change = (p) => { const x = o.slice(); x[p] ^= 1; return x; };
  await refuse(d(change(20)), "mdp");
  await refuse(d(change(o.length - 3)), "integrite");
  const pas = BLOC + 16;
  await refuse(d(o.slice(0, ENTETE + 2 * pas)), "integrite"); // dernier bloc enlevé
  await refuse(d(coller(o.slice(0, ENTETE + pas), o.slice(ENTETE + 2 * pas, ENTETE + 3 * pas), o.slice(ENTETE + pas, ENTETE + 2 * pas), o.slice(ENTETE + 3 * pas))), "integrite"); // blocs échangés
  await refuse(d(coller(o, new Uint8Array(40))), "integrite"); // ajout à la fin
  await refuse(d(versOctets("pas un coffre du tout, mais assez long pour être lu")), "format");
  const bombe = o.slice(); new DataView(bombe.buffer).setUint32(9, 4e9);
  await refuse(d(bombe), "format");
});
test("chiffrement : PBKDF2 marche aussi, et un mot de passe court est refusé", async () => {
  const c = await chiffrer(new Blob(["x"]), { nom: "a" }, "motdepasse-test", undefined, true);
  assert.equal(c.methode, "PBKDF2-HMAC-SHA-256");
  assert.equal(await (await dechiffrer(c.blob, "motdepasse-test")).blob.text(), "x");
  await assert.rejects(chiffrer(new Blob(["x"]), {}, "court"));
});

// ---------- PNG et message caché ----------
test("PNG : relu à l'identique par une autre bibliothèque, et l'inverse", async () => {
  for (const im of [image(37, 21), image(16, 9, (i) => i % 256)]) {
    const p = await ecrirePng(im);
    assert.deepEqual(new Uint8Array(PNG.sync.read(Buffer.from(p)).data), new Uint8Array(im.pixels));
    const autre = new PNG({ width: im.largeur, height: im.hauteur }); autre.data = Buffer.from(im.pixels);
    assert.deepEqual((await lirePng(new Uint8Array(PNG.sync.write(autre)))).pixels, im.pixels);
  }
  assert.equal(crc32(versOctets("123456789")), 0xcbf43926);
});
test("message caché : aller-retour à travers un vrai fichier PNG", async () => {
  for (const [m, mdp] of [["Rendez-vous à 18 h 🔐", ""], ["Rendez-vous à 18 h 🔐", "ouvre-toi"]]) {
    const im = image(90, 60, (i) => (i % 5 ? 255 : 40)), c = await cacher(im, m, mdp || undefined);
    const r = await extraire(await lirePng(await ecrirePng(c.image)), mdp);
    assert.deepEqual(r, { message: m, chiffre: Boolean(mdp) });
    for (let i = 0; i < im.pixels.length; i++) assert.ok(Math.abs(im.pixels[i] - c.image.pixels[i]) <= 1);
  }
});
test("message caché : capacité exacte, puis refus à un octet de plus", async () => {
  const im = image(40, 40), max = capacite(im.pixels);
  assert.equal((await extraire((await cacher(im, "a".repeat(max))).image)).message.length, max);
  await assert.rejects(cacher(im, "a".repeat(max + 1)), /trop long/);
  const mc = capacite(im.pixels, true);
  assert.equal((await extraire((await cacher(im, "b".repeat(mc), "ouvre-toi")).image, "ouvre-toi")).message.length, mc);
});
test("message caché : image vide, modifiée ou mauvais mot de passe", async () => {
  await refuse(extraire(image(50, 50)), "rien");
  const { image: c } = await cacher(image(90, 60), "secret", "ouvre-toi");
  await refuse(extraire(c), "mdp"); await refuse(extraire(c, "faux-mdp"), "mdp");
  const { image: d } = await cacher(image(60, 60), "un message un peu long pour ce test");
  d.pixels[4 * 60] ^= 1; await refuse(extraire(d), "abime");
});

// ---------- QR ----------
export function dessinerQr(texte, k = 6, marge = 4) {
  const q = qrcode(0, "M"); q.addData(texte); q.make();
  const n = q.getModuleCount(), L = (n + 2 * marge) * k, pixels = new Uint8ClampedArray(L * L * 4).fill(255);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = Math.floor(x / k) - marge, j = Math.floor(y / k) - marge; if (i >= 0 && j >= 0 && i < n && j < n && q.isDark(j, i)) pixels.fill(0, (y * L + x) * 4, (y * L + x) * 4 + 3); }
  return { largeur: L, hauteur: L, pixels };
}
test("QR : lu à plusieurs tailles, et le type est reconnu", () => {
  for (const k of [2, 6, 40]) assert.equal(lireQr(dessinerQr("https://exemple.fr/a?b=c", k)).texte, "https://exemple.fr/a?b=c");
  assert.throws(() => lireQr(image(80, 80)), /Aucun QR/);
  assert.equal(typeQr("WIFI:T:WPA;S:Ma\\;Box;P:secret;;").champs[0][1], "Ma;Box");
  assert.equal(typeQr("otpauth://totp/x?secret=A").signals[0].gravite, "fort");
  assert.equal(typeQr("exemple.fr/promo").type, "lien");
  assert.equal(typeQr("Bonjour tout le monde").type, "texte");
});

// ---------- Codes historiques ----------
test("César et Vigenère : exemples connus", () => {
  assert.equal(cesar("Veni, vidi!", 3), "Yhql, ylgl!");
  assert.equal(cesar(cesar("Été 2026", 11), -11), "Ete 2026");
  assert.equal(vigenere("ATTACKATDAWN", "LEMON").texte, "LXFOPVEFRNHR");
  assert.equal(vigenere("LXFOPVEFRNHR", "lemon", -1).texte, "ATTACKATDAWN");
  assert.equal(vigenere("a b-c", "BC").etapes.map((e) => e.cle).join(""), "BCB");
  const f = forceBrute(cesar("Le message secret est cache sous la pierre du jardin", 17));
  assert.equal(f.length, 26); assert.equal(f.find((x) => x.probable).decalage, 17);
});

// ---------- JWT ----------
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
const jeton = (h, p, s = "a".repeat(43)) => `${b64(h)}.${b64(p)}.${s}`;
test("JWT : exemple officiel, dates et secrets", () => {
  const j = lireJwt("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c");
  assert.equal(j.contenu.name, "John Doe"); assert.equal(j.tailleSignature, 32); assert.equal(+j.dates.iat, 1516239022000);
  assert.equal(lireJwt(jeton({ alg: "HS256" }, { exp: 100 }), 101000).etat.code, "expire");
  assert.equal(lireJwt(jeton({ alg: "HS256" }, { exp: 100 }), 99000).etat.code, "non-expire");
  assert.equal(lireJwt(jeton({ alg: "HS256" }, { nbf: 200, exp: 300 }), 99000).etat.code, "pas-encore");
  assert.ok(lireJwt(jeton({ alg: "none" }, {}, "")).signals.some((s) => s.gravite === "fort"));
  assert.equal(lireJwt(jeton({ alg: "HS256" }, { a: { password: "x" }, email: "a@b.fr" })).sensibles.length, 2);
});
test("JWT : jamais dit « valide », et le n'importe quoi est refusé", () => {
  assert.doesNotMatch(JSON.stringify(lireJwt(jeton({ alg: "HS256" }, { exp: 9e9 }))), /"[^"]*\bvalide\b/i);
  for (const t of ["", "abc", "a.b", "a.b.c", "a.b.c.d.e", jeton("texte", {}), jeton({}, "[1]")]) assert.throws(() => lireJwt(t), { name: "ErreurOutil" });
});

// ---------- Encodage ----------
test("encodage : aller-retour avec accents et emoji", () => {
  for (const e of Object.values(ENCODAGES)) { assert.equal(e.decoder(e.encoder("Été 🔐 100 %")), "Été 🔐 100 %"); }
  assert.equal(ENCODAGES.base64.encoder("Bonjour"), "Qm9uam91cg==");
  for (const [k, t] of [["base64", "é"], ["hex", "abc"], ["binaire", "101"], ["url", "%E0%A4%A"]]) assert.throws(() => ENCODAGES[k].decoder(t), { name: "ErreurOutil" });
});

// ---------- Métadonnées ----------
test("PNG : textes retirés, pixels intacts", async () => {
  const im = image(20, 10), p = await ecrirePng(im), corps = versOctets("tEXtAuthor\0Amine"), bloc = new Uint8Array(corps.length + 8), v = new DataView(bloc.buffer);
  v.setUint32(0, corps.length - 4); bloc.set(corps, 4); v.setUint32(corps.length + 4, crc32(corps));
  const sale = coller(p.slice(0, 33), bloc, p.slice(33), versOctets("PK caché après la fin"));
  const avant = await lireMetadonnees(sale);
  assert.ok(avant.infos.some((i) => i.valeur === "Amine")); assert.equal(avant.blocs.length, 2);
  const n = await nettoyer(sale);
  assert.deepEqual(n.octets, p); assert.equal((await lireMetadonnees(n.octets)).infos.length, 0);
});
test("fichiers faux ou abîmés : une erreur claire", async () => {
  await assert.rejects(lireMetadonnees(versOctets("bonjour, je ne suis pas une image")), { name: "ErreurOutil" });
  await assert.rejects(nettoyer(Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1, 2, 3])), { name: "ErreurOutil" });
  const p = await ecrirePng(image(10, 10));
  await assert.rejects(lirePng(p.slice(0, 60)), { name: "ErreurOutil" });
});
