// Fabrique les fichiers des défis avec les vrais outils du coffre. ATTENTION : les réponses sont ici.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash, createHmac } from "node:crypto";
import qrcode from "qrcode-generator";
import { paysage } from "./paysage.mjs";
import { cesar, vigenere } from "../src/coeur/classique.js";
import { cacher } from "../src/coeur/stegano.js";
import { ecrirePng } from "../src/coeur/png.js";
import { chiffrer } from "../src/coeur/chiffrement.js";

const sortie = new URL("../src/coeur/", import.meta.url);
const ecrire = (nom, t) => writeFileSync(new URL(nom, sortie), t);
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function dessinQr(texte, k = 9, fond = [255, 255, 255], encre = [16, 24, 40]) {
  const q = qrcode(0, "M"); q.addData(texte); q.make();
  const n = q.getModuleCount(), L = (n + 8) * k, pixels = new Uint8ClampedArray(L * L * 4);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = Math.floor(x / k) - 4, j = Math.floor(y / k) - 4; pixels.set([...(i >= 0 && j >= 0 && i < n && j < n && q.isDark(j, i) ? encre : fond), 255], (y * L + x) * 4); }
  return { largeur: L, hauteur: L, pixels };
}
const contrat = (prix) => `CONTRAT DE VENTE\n\nEntre Mme Lefèvre, vendeuse, et M. Benali, acheteur.\nObjet : un vélo électrique, numéro de cadre 88-417.\nPrix convenu : ${prix} euros, payés le jour de la remise.\n\nFait à Aix-en-Provence, le 3 mars 2026.\n`;
const A = contrat("1 240"), B = contrat("1 540"), sha = (t) => createHash("sha256").update(t).digest("hex");
const debut = 1767258000;
const j = `${b64u({ alg: "HS256", typ: "JWT" })}.${b64u({ iss: "intranet.exemple.fr", sub: "417", name: "Camille Roux", role: "stagiaire", mot_de_passe_provisoire: "tulipe-42", iat: debut, exp: debut + 8 * 3600 })}`;

const TEXTES = {
  mdp: "M@rs31ll3!98",
  lien: "https://www.paypal.com-verification.support-client.xyz/connexion?email=camille@exemple.fr&etape=2",
  empreinte: sha(A),
  cesar: cesar("Rendez-vous sous le grand chene a minuit. Apportez la lanterne et ne parlez a personne.", 19),
  vigenere: vigenere("LE CODE DE LA PORTE EST SEPT NEUF TROIS. BRULEZ CE MESSAGE APRES LECTURE.", "COBALT").texte,
  jeton: `${j}.${createHmac("sha256", "cle-du-defi").update(j).digest("base64url")}`,
  fichier: "renard-bleu-1987",
};
const png = async (im) => Buffer.from(await ecrirePng(im)), octets = async (b) => Buffer.from(await b.arrayBuffer());
const carnet = "Carnet de bord, page 12\n\nLe trésor est resté dans la grotte. Un hibou le garde, il ne dort jamais.\nSi quelqu'un lit cette page, c'est qu'il avait le bon mot de passe.\n";
const scelle = await cacher(dessinQr(vigenere("LE SEUL TRESOR DE CE COFFRE EST LA CURIOSITE", "MERIDIEN").texte), "La clé de Vigenère est le modèle de l'appareil photo.");
const fichiers = {
  "contrat-A.txt": ["text/plain", Buffer.from(A)], "contrat-B.txt": ["text/plain", Buffer.from(B)],
  "carte-postale.png": ["image/png", await png((await cacher(paysage(520, 340), "Bien reçu ta carte. Le mot secret est : HORIZON. Ne le dis à personne.")).image)],
  "borne-parking.png": ["image/png", await png(dessinQr("http://203.0.113.42/paiement-parking/connexion?borne=117&next=https://collecte-cartes.example/etape2"))],
  "carnet.coffre": ["application/octet-stream", await octets((await chiffrer(new Blob([carnet]), { nom: "carnet.txt", type: "text/plain" }, TEXTES.fichier)).blob)],
  "photo.jpg": ["image/jpeg", readFileSync(new URL("photo-defi.jpg", import.meta.url))],
  "scelle.coffre": ["application/octet-stream", await octets((await chiffrer(new Blob([await png(scelle.image)]), { nom: "carte.png", type: "image/png" }, "aurore-boreale")).blob)],
};
ecrire("defis-fichiers.gen.js", `// Fabriqué par scripts/fabriquer-defis.mjs\nexport const FICHIERS = {\n${Object.entries(fichiers).map(([n, [t, o]]) => `  ${JSON.stringify(n)}: [${JSON.stringify(t)}, "${o.toString("base64")}"],`).join("\n")}\n};\n`);

const R = { mdp: [["marseille"]], lien: [["support-client.xyz"], ["email"]], empreinte: [[sha(B).slice(0, 8)], ["b"]], image: [["horizon"]], qr: [["203.0.113.42"], ["collecte-cartes.example", "collecte-cartes.example/etape2"]], cesar: [["lanterne", "lalanterne", "unelanterne"], ["19", "7"]], vigenere: [["cobalt"], ["793"]], jeton: [["tulipe-42"], ["8", "8h", "8heures"]], fichier: [["hibou", "unhibou", "lehibou"], ["non"]], final: [["curiosite", "lacuriosite"]] };
const h = (d, q, t) => createHash("sha256").update(`coffre|${d}|${q}|${t}`).digest("hex");
const REPONSES = Object.fromEntries(Object.entries(R).map(([d, qs]) => [d, qs.map((l, q) => l.map((t) => h(d, q, t)))]));
ecrire("defis-donnees.gen.js", `// Fabriqué par scripts/fabriquer-defis.mjs\nexport const TEXTES = ${JSON.stringify(TEXTES, null, 2)};\nexport const REPONSES = ${JSON.stringify(REPONSES, null, 2)};\n`);
for (const [n, [, o]] of Object.entries(fichiers)) console.log(n, o.length);
