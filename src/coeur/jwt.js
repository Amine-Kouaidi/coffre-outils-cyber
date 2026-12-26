// Lit un JWT. Décoder n'est PAS vérifier : la signature n'est jamais contrôlée ici.
import { base64VersOctets } from "./encodage.js";
import { versTexte, ErreurOutil } from "./octets.js";

export const CLAIMS = {
  iss: "Émetteur : qui a créé le jeton", sub: "Sujet : à qui appartient le jeton", aud: "Audience : pour quel service",
  exp: "Expiration", nbf: "Pas valable avant", iat: "Créé le", jti: "Identifiant unique du jeton",
  auth_time: "Date de connexion", scope: "Droits accordés", azp: "Application autorisée", nonce: "Valeur anti-rejeu",
  role: "Rôle", roles: "Rôles", name: "Nom", email: "Adresse e-mail",
};
export const DATES = ["iat", "nbf", "exp", "auth_time"];
const ALGOS = {
  HS: ["HMAC", "Une seule clé secrète partagée signe et vérifie."],
  RS: ["RSA", "Une clé privée signe, une clé publique vérifie."],
  ES: ["ECDSA", "Courbe elliptique : une clé privée signe, une clé publique vérifie."],
  PS: ["RSA-PSS", "RSA avec un remplissage plus moderne."],
  Ed: ["EdDSA", "Courbe elliptique moderne : clé privée pour signer, publique pour vérifier."],
};
const SENSIBLES = [
  [/(pass(word|wd)?|mdp|mot_?de_?passe|pwd|secret|private|api_?key|cle_)/i, "fort", "Un secret ne doit jamais être dans un jeton : tout le monde peut le lire."],
  [/(iban|card|carte|cvv|ssn|secu|nir)/i, "fort", "Donnée bancaire ou administrative."],
  [/(e?mail|phone|tel|mobile|address|adresse|birth|naissance|name|nom|prenom)/i, "moyen", "Donnée personnelle lisible par tous."],
  [/(role|admin|scope|permission|group)/i, "info", "Montre les droits du compte."],
  [/^(ip|ip_?addr.*)$/i, "moyen", "Adresse IP d'une personne."],
];

function lirePartie(texte, nom) {
  if (!texte) throw new ErreurOutil(`La partie « ${nom} » est vide.`);
  let clair;
  try { clair = versTexte(base64VersOctets(texte)); } catch { throw new ErreurOutil(`La partie « ${nom} » n'est pas du Base64URL lisible.`); }
  let objet;
  try { objet = JSON.parse(clair); } catch { throw new ErreurOutil(`La partie « ${nom} » se décode, mais ce n'est pas du JSON.`); }
  if (typeof objet !== "object" || objet === null || Array.isArray(objet)) throw new ErreurOutil(`La partie « ${nom} » doit être un objet JSON.`);
  return objet;
}

export function lireJwt(brut, maintenant = Date.now()) {
  const jeton = brut.trim().replace(/^bearer\s+/i, "").replace(/\s+/g, "");
  if (!jeton) throw new ErreurOutil("Collez un jeton.");
  if (jeton.length > 100000) throw new ErreurOutil("Ce jeton est trop long (100 000 caractères maximum).");
  const parties = jeton.split(".");
  if (parties.length === 5) throw new ErreurOutil("Ce jeton a 5 parties : c'est un JWE, son contenu est chiffré. Il faut la clé pour le lire.");
  if (parties.length !== 3) throw new ErreurOutil(`Un JWT a 3 parties séparées par des points. Ici il y en a ${parties.length}.`);
  const entete = lirePartie(parties[0], "Header"), contenu = lirePartie(parties[1], "Payload");

  const signals = [];
  const dire = (gravite, titre, detail) => signals.push({ gravite, titre, detail });
  const alg = typeof entete.alg === "string" ? entete.alg : "";
  const [famille, role] = ALGOS[alg.slice(0, 2)] || ["Inconnu", "Algorithme non reconnu."];
  let tailleSignature = null;
  if (parties[2]) { try { tailleSignature = base64VersOctets(parties[2]).length; } catch { dire("fort", "Signature illisible", "La troisième partie n'est pas du Base64URL."); } }
  if (!alg) dire("fort", "Aucun algorithme", "Le header doit contenir « alg ».");
  else if (alg.toLowerCase() === "none") dire("fort", "Algorithme « none »", "Ce jeton n'est pas signé : n'importe qui peut le fabriquer. Un serveur doit le refuser.");
  if (!parties[2] && alg.toLowerCase() !== "none") dire("fort", "Signature absente", "Le header annonce une signature, mais la troisième partie est vide.");
  const attendue = { HS256: 32, HS384: 48, HS512: 64, ES256: 64, ES384: 96, ES512: 132, EdDSA: 64 }[alg];
  if (attendue && tailleSignature && tailleSignature !== attendue) dire("moyen", "Taille de signature étrange", `${alg} donne ${attendue} octets, ici il y en a ${tailleSignature}.`);
  if (entete.jku || entete.x5u || entete.jwk) dire("moyen", "Le jeton indique sa propre clé", "Un serveur ne doit pas faire confiance à une clé donnée par le jeton lui-même.");

  const dates = {};
  for (const c of DATES) {
    if (contenu[c] === undefined) continue;
    if (typeof contenu[c] !== "number" || !Number.isFinite(contenu[c]) || Math.abs(contenu[c]) > 8.64e12) { dire("moyen", `Date « ${c} » mal écrite`, "Elle doit être un nombre de secondes."); continue; }
    if (contenu[c] > 1e11) dire("moyen", `Date « ${c} » en millisecondes ?`, "La norme demande des secondes. Le serveur risque de la lire beaucoup trop loin dans le futur.");
    dates[c] = new Date(contenu[c] * 1000);
  }
  let etat = { code: "sans-date", titre: "Pas de date d'expiration", detail: "Le jeton ne dit pas quand il s'arrête." };
  if (dates.exp) etat = +dates.exp <= maintenant
    ? { code: "expire", titre: "Expiré", detail: "D'après sa date « exp », ce jeton ne doit plus être accepté." }
    : { code: "non-expire", titre: "Pas encore expiré", detail: "D'après sa date « exp » seulement. Cela ne prouve pas que le jeton est vrai." };
  else dire("moyen", "Pas d'expiration", "S'il est volé, il peut servir très longtemps.");
  if (dates.nbf && +dates.nbf > maintenant) etat = { code: "pas-encore", titre: "Pas encore utilisable", detail: "Sa date « nbf » est dans le futur." };
  if (dates.iat && +dates.iat > maintenant + 60000) dire("moyen", "Créé dans le futur", "La date « iat » est après maintenant.");
  if (dates.exp && dates.iat && dates.exp - dates.iat > 30 * 864e5) dire("info", "Durée de vie longue", `Environ ${Math.round((dates.exp - dates.iat) / 864e5)} jours entre la création et la fin.`);

  const sensibles = [];
  (function chercher(o, chemin) {
    for (const [cle, val] of Object.entries(o)) {
      const c = chemin ? `${chemin}.${cle}` : cle;
      if (val && typeof val === "object") { if (chemin.split(".").length < 8) chercher(val, c); continue; }
      if (cle in CLAIMS && !["role", "roles", "name", "email", "scope"].includes(cle)) continue;
      const r = SENSIBLES.find(([motif]) => motif.test(cle)) || (typeof val === "string" && /^[^@\s]+@[^@\s]+\.\w+$/.test(val) ? [0, "moyen", "Ressemble à une adresse e-mail."] : null);
      if (r) sensibles.push({ chemin: c, gravite: r[1], detail: r[2] });
    }
  })(contenu, "");
  return { parties, entete, contenu, alg, famille, role, tailleSignature, dates, etat, signals, sensibles };
}
