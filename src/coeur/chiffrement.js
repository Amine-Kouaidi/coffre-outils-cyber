// Chiffrement de fichiers : AES-256-GCM (navigateur) + clé fabriquée par Argon2id (hash-wasm).
//
// Format .coffre, version 1 :
//   0  8  "COFFREv1"          8  1  méthode de clé (1 = Argon2id, 2 = PBKDF2-SHA-256)
//   9  4  mémoire en Kio     13  4  passages          17  1  parallélisme
//  18 16  sel au hasard      34  7  début du nonce    41  4  taille d'un bloc
//  45  …  blocs AES-GCM (chacun avec son tag de 16 octets)
// Le fichier est coupé en blocs. Nonce = début (7) + numéro du bloc (4) + 1 si c'est le dernier (1).
// Ainsi on ne peut ni échanger, ni enlever, ni couper des blocs sans que ce soit détecté.
// Tout l'en-tête est authentifié avec chaque bloc. Le nom du fichier est chiffré, lui aussi.
import { argon2id } from "hash-wasm";
import { octetsAuHasard } from "./hasard.js";
import { versOctets, versTexte, coller, ErreurOutil } from "./octets.js";

const MAGIE = versOctets("COFFREv1");
export const ENTETE = 45, BLOC = 1 << 20, MDP_MIN = 8, TAILLE_MAX = 1e9;
const ARGON = { memoire: 65536, passages: 3, parallele: 4 }; // conseil de la RFC 9106
const PBKDF2 = 600000; // conseil de l'OWASP
export const estCoffre = (o) => MAGIE.every((x, i) => o[i] === x);

async function fabriquerCle(mdp, sel, k) {
  const secret = versOctets(mdp.normalize("NFC"));
  let brut;
  if (k.methode === 1) brut = await argon2id({ password: secret, salt: sel, memorySize: k.memoire, iterations: k.passages, parallelism: k.parallele, hashLength: 32, outputType: "binary" });
  else {
    const base = await crypto.subtle.importKey("raw", secret, "PBKDF2", false, ["deriveBits"]);
    brut = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sel, iterations: k.passages }, base, 256));
  }
  const cle = await crypto.subtle.importKey("raw", brut, "AES-GCM", false, ["encrypt", "decrypt"]);
  brut.fill(0); secret.fill(0);
  return cle;
}
function nonce(debut, numero, dernier) {
  const n = new Uint8Array(12);
  n.set(debut);
  new DataView(n.buffer).setUint32(7, numero);
  n[11] = dernier ? 1 : 0;
  return n;
}
const lire = async (blob, a, b) => new Uint8Array(await blob.slice(a, b).arrayBuffer());

// Lit le contenu clair (petit en-tête chiffré avec le nom, puis le fichier) à n'importe quel endroit.
async function lireClair(tete, blob, a, b) {
  const debut = a < tete.length ? tete.subarray(a, Math.min(b, tete.length)) : new Uint8Array(0);
  return b > tete.length ? coller(debut, await lire(blob, Math.max(0, a - tete.length), b - tete.length)) : debut;
}

export async function chiffrer(blob, { nom = "fichier", type = "" }, mdp, surProgres = () => {}, forcerPbkdf2 = false) {
  if (mdp.length < MDP_MIN) throw new ErreurOutil(`Le mot de passe doit avoir au moins ${MDP_MIN} caractères.`);
  if (blob.size > TAILLE_MAX) throw new ErreurOutil("Fichier trop gros (1 Go maximum).");
  const sel = octetsAuHasard(16), debut = octetsAuHasard(7);
  let k = { methode: 1, ...ARGON }, cle;
  surProgres(0, "Fabrication de la clé");
  try { if (forcerPbkdf2) throw 0; cle = await fabriquerCle(mdp, sel, k); }
  catch { k = { methode: 2, memoire: 0, passages: PBKDF2, parallele: 1 }; cle = await fabriquerCle(mdp, sel, k); }

  const entete = new Uint8Array(ENTETE), v = new DataView(entete.buffer);
  entete.set(MAGIE); entete[8] = k.methode; v.setUint32(9, k.memoire); v.setUint32(13, k.passages); entete[17] = k.parallele;
  entete.set(sel, 18); entete.set(debut, 34); v.setUint32(41, BLOC);
  const infos = versOctets(JSON.stringify({ nom: nom.slice(0, 300), type: type.slice(0, 100) })), tete = new Uint8Array(4 + infos.length);
  new DataView(tete.buffer).setUint32(0, infos.length); tete.set(infos, 4);

  const total = tete.length + blob.size, nb = Math.ceil(total / BLOC), morceaux = [entete];
  for (let i = 0; i < nb; i++) {
    const clair = await lireClair(tete, blob, i * BLOC, Math.min(total, (i + 1) * BLOC));
    morceaux.push(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce(debut, i, i === nb - 1), additionalData: entete }, cle, clair)));
    surProgres((i + 1) / nb, "Chiffrement");
  }
  return { blob: new Blob(morceaux, { type: "application/octet-stream" }), methode: k.methode === 1 ? "Argon2id" : "PBKDF2-HMAC-SHA-256", blocs: nb };
}

export async function lireEntete(blob) {
  const o = await lire(blob, 0, ENTETE);
  if (o.length < ENTETE || !estCoffre(o)) throw new ErreurOutil("Ce fichier n'a pas été chiffré par ce coffre (il doit finir par .coffre).", "format");
  const v = new DataView(o.buffer);
  const e = { octets: o, methode: o[8], memoire: v.getUint32(9), passages: v.getUint32(13), parallele: o[17], sel: o.slice(18, 34), debut: o.slice(34, 41), bloc: v.getUint32(41) };
  // Limites : un faux fichier ne doit pas pouvoir bloquer l'ordinateur.
  const ok = e.methode === 1 ? e.memoire >= 8192 && e.memoire <= 262144 && e.passages >= 1 && e.passages <= 10 && e.parallele >= 1 && e.parallele <= 8 : e.methode === 2 && e.passages >= 100000 && e.passages <= 5e6;
  if (!ok || e.bloc < 65536 || e.bloc > 1 << 24) throw new ErreurOutil("L'en-tête de ce fichier est abîmé ou a été modifié.", "format");
  return e;
}

export async function dechiffrer(blob, mdp, surProgres = () => {}) {
  if (!mdp) throw new ErreurOutil("Entrez le mot de passe.");
  const e = await lireEntete(blob);
  const pas = e.bloc + 16, corps = blob.size - ENTETE, nb = Math.ceil(corps / pas);
  if (corps < 21) throw new ErreurOutil("Ce fichier est incomplet.", "format");
  surProgres(0, "Fabrication de la clé");
  const cle = await fabriquerCle(mdp, e.sel, e), morceaux = [];
  for (let i = 0; i < nb; i++) {
    const bloc = await lire(blob, ENTETE + i * pas, Math.min(blob.size, ENTETE + (i + 1) * pas));
    try { morceaux.push(new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce(e.debut, i, i === nb - 1), additionalData: e.octets }, cle, bloc))); }
    catch {
      throw i === 0 ? new ErreurOutil("Mot de passe incorrect, ou fichier modifié. Rien n'a été déchiffré.", "mdp")
        : new ErreurOutil(`Le fichier est abîmé ou a été modifié (bloc ${i + 1} sur ${nb}). Par sécurité, rien n'est rendu.`, "integrite");
    }
    surProgres((i + 1) / nb, "Déchiffrement");
  }
  const premier = morceaux[0], n = new DataView(premier.buffer).getUint32(0);
  let infos;
  try { infos = JSON.parse(versTexte(premier.subarray(4, 4 + n))); } catch { throw new ErreurOutil("Le contenu est illisible.", "format"); }
  morceaux[0] = premier.subarray(4 + n);
  return { blob: new Blob(morceaux, { type: "application/octet-stream" }), nom: String(infos.nom || "fichier").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_"), type: String(infos.type || "") };
}

// Pour un petit message (stéganographie) : même recette, un seul bloc.
export async function chiffrerOctets(octets, mdp) {
  const { blob } = await chiffrer(new Blob([octets]), { nom: "" }, mdp);
  return new Uint8Array(await blob.arrayBuffer());
}
export async function dechiffrerOctets(octets, mdp) {
  const { blob } = await dechiffrer(new Blob([octets]), mdp);
  return new Uint8Array(await blob.arrayBuffer());
}
