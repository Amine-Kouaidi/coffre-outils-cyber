// Les 10 défis. Les réponses ne sont pas écrites ici : on garde seulement leur empreinte SHA-256.
import { versOctets, enHex } from "./octets.js";
import { REPONSES, TEXTES } from "./defis-donnees.gen.js";

export const normaliser = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^https?:\/\//, "").replace(/[«»"'’`.\s]+$|^[«»"'’`\s]+/g, "").replace(/\s+/g, "");
export const empreinteReponse = async (defi, question, texte) => enHex(new Uint8Array(await crypto.subtle.digest("SHA-256", versOctets(`coffre|${defi}|${question}|${normaliser(texte)}`))));

export const DEFIS = [
  { id: "mdp", titre: "Le mot de passe oublié", outil: "password-lab", niveau: "Facile", xp: 50,
    histoire: "Un collègue jure que son mot de passe est solide : il a mis des chiffres, un signe et des lettres bizarres.",
    donnee: TEXTES.mdp, nature: "Mot de passe",
    questions: ["Quel mot du dictionnaire se cache dedans ?"],
    indices: ["Collez-le dans Password Lab et lisez les faiblesses trouvées.", "Le @ remplace un a, le 3 remplace un e. Et le 1 ?"],
    lecon: "Remplacer des lettres par des signes ne sert presque à rien : les logiciels d'attaque connaissent ces astuces depuis longtemps." },
  { id: "lien", titre: "Le lien suspect", outil: "url-analyzer", niveau: "Facile", xp: 50,
    histoire: "Vous recevez ce message : « Votre compte PayPal est limité, cliquez vite ». Avant de cliquer, regardez l'adresse.",
    donnee: TEXTES.lien, nature: "Adresse",
    questions: ["À quel domaine appartient vraiment ce site ? (nom + extension)", "Quel est le nom du paramètre qui contient une donnée personnelle ?"],
    indices: ["Le vrai domaine se lit juste avant le premier « / », en partant de la droite.", "Dans URL Analyzer, regardez le bloc « Domaine principal » et le bloc « Extension »."],
    lecon: "Tout ce qui est à gauche du domaine est choisi librement par le propriétaire. Écrire « paypal.com » à gauche ne coûte rien." },
  { id: "empreinte", titre: "L'empreinte mystérieuse", outil: "hash-lab", niveau: "Facile", xp: 75,
    histoire: "Deux copies du même contrat circulent. L'une a été modifiée. Le notaire a gardé l'empreinte SHA-256 de l'original.",
    donnee: TEXTES.empreinte, nature: "SHA-256 de l'original", fichiers: ["contrat-A.txt", "contrat-B.txt"],
    questions: ["Quels sont les 8 premiers caractères du SHA-256 du contrat modifié ?", "Quelle est la lettre du contrat modifié, A ou B ?"],
    indices: ["Hash Lab sait comparer deux fichiers côte à côte.", "Celui qui n'a pas la même empreinte que l'original est le faux."],
    lecon: "Un seul chiffre changé dans le contrat, et toute l'empreinte est différente. C'est l'effet avalanche." },
  { id: "image", titre: "Le message caché", outil: "steganography-lab", niveau: "Moyen", xp: 100,
    histoire: "Cette carte postale a l'air banale. Pourtant, l'expéditeur a laissé un mot pour vous à l'intérieur.",
    fichiers: ["carte-postale.png"],
    questions: ["Quel est le mot secret ?"],
    indices: ["Le message est dans le dernier bit de chaque couleur.", "Ouvrez Steganography Lab, onglet « Retrouver un message »."],
    lecon: "Le message a changé certaines couleurs de 1 sur 255 : l'œil ne voit rien." },
  { id: "qr", titre: "Le QR code inconnu", outil: "qr-inspector", niveau: "Moyen", xp: 75,
    histoire: "Un autocollant a été posé sur une borne de parking : « Payez ici ». Regardez où il mène, sans l'ouvrir.",
    fichiers: ["borne-parking.png"],
    questions: ["Quelle est l'adresse IP utilisée à la place d'un nom de site ?", "Vers quel site le lien vous enverrait-il ensuite ?"],
    indices: ["QR Inspector lit le code sans jamais l'ouvrir.", "Un paramètre du lien contient une deuxième adresse."],
    lecon: "Un faux QR code collé sur un vrai panneau est une arnaque courante. Lisez toujours l'adresse avant d'ouvrir." },
  { id: "cesar", titre: "Le message de César", outil: "classical-crypto-lab", niveau: "Facile", xp: 75,
    histoire: "Un message codé a été trouvé sous un banc. Chaque lettre a été décalée du même nombre de cases.",
    donnee: TEXTES.cesar, nature: "Message codé",
    questions: ["Quel objet faut-il apporter ?", "Quel décalage a servi à coder le message ?"],
    indices: ["Il n'y a que 26 décalages possibles.", "L'attaque par force brute les montre tous : une seule ligne est en français."],
    lecon: "Avec seulement 26 clés, un ordinateur casse ce code tout de suite. AES-256 en a 2 puissance 256." },
  { id: "vigenere", titre: "La clé de Vigenère", outil: "classical-crypto-lab", niveau: "Difficile", xp: 125,
    histoire: "Ce message utilise Vigenère. On ne connaît pas la clé, mais on sait que le message commence par « LE CODE DE LA PORTE ».",
    donnee: TEXTES.vigenere, nature: "Message codé",
    questions: ["Quelle est la clé ?", "Quel est le code de la porte ? (3 chiffres)"],
    indices: ["Lettre codée moins lettre claire = lettre de la clé.", "Déchiffrez le message en mettant comme clé le début que vous connaissez : LECODEDELAPORTE.", "Le début du résultat répète la clé en boucle. Où recommence-t-elle ?"],
    lecon: "Connaître un petit bout du message suffit à retrouver la clé. Les chiffrements modernes résistent à cette attaque." },
  { id: "jeton", titre: "Le jeton mystérieux", outil: "jwt-inspector", niveau: "Moyen", xp: 100,
    histoire: "Un développeur a mis un secret dans un jeton en pensant que personne ne pourrait le lire.",
    donnee: TEXTES.jeton, nature: "JWT",
    questions: ["Quel est le mot de passe provisoire ?", "Combien d'heures le jeton était-il utilisable ?"],
    indices: ["Un JWT est encodé, pas chiffré.", "La durée est l'écart entre « iat » et « exp »."],
    lecon: "La signature empêche de modifier un jeton, pas de le lire." },
  { id: "fichier", titre: "Le fichier protégé", outil: "file-encryption", niveau: "Moyen", xp: 125,
    histoire: "Ce fichier a été chiffré avec le mot de passe ci-dessous. Ouvrez-le, puis chiffrez-le vous-même deux fois avec le même mot de passe.",
    donnee: TEXTES.fichier, nature: "Mot de passe", fichiers: ["carnet.coffre"],
    questions: ["Quel animal garde le trésor, d'après le carnet ?", "Vos deux fichiers chiffrés ont-ils la même empreinte ? (oui ou non)"],
    indices: ["Déchiffrez dans File Encryption, téléchargez le résultat et ouvrez-le.", "Comparez vos deux fichiers .coffre dans Hash Lab.", "Le sel et le nonce sont tirés au hasard à chaque fois."],
    lecon: "Même fichier, même mot de passe, et pourtant deux résultats différents : un espion ne peut pas deviner que c'est le même contenu." },
  { id: "final", titre: "L'épreuve finale", outil: "privacy-cleaner", niveau: "Expert", xp: 300,
    histoire: "Une photo et un fichier scellé. Tout ce qu'il faut est là : chaque étape donne la clé de la suivante.",
    fichiers: ["photo.jpg", "scelle.coffre"],
    questions: ["Quel est le trésor ? (un seul mot)"],
    indices: ["Une photo parle beaucoup : commencez par ses métadonnées.", "La description est codée. 26 essais suffisent.", "Le fichier scellé contient une image avec un QR code… et un message caché dedans.", "Le modèle de l'appareil photo sert de clé pour le texte du QR code."],
    lecon: "Vous avez enchaîné métadonnées, César, AES-256-GCM, QR code, stéganographie et Vigenère." },
];
export const defi = (id) => DEFIS.find((d) => d.id === id);
export async function bonneReponse(id, question, texte) {
  return Boolean(normaliser(texte)) && REPONSES[id][question].includes(await empreinteReponse(id, question, texte));
}

// ---------- Niveaux et badges ----------
export const NIVEAUX = [[0, "Visiteur"], [100, "Apprenti"], [250, "Serrurier"], [450, "Enquêteur"], [700, "Analyste"], [900, "Gardien du coffre"]];
export function niveauPour(xp) {
  let i = NIVEAUX.findLastIndex(([seuil]) => xp >= seuil);
  const suivant = NIVEAUX[i + 1];
  return { numero: i + 1, nom: NIVEAUX[i][1], debut: NIVEAUX[i][0], fin: suivant?.[0] ?? null, part: suivant ? (xp - NIVEAUX[i][0]) / (suivant[0] - NIVEAUX[i][0]) : 1 };
}
// Un indice coûte 20 % de l'XP du défi, jamais plus de 60 %.
export const xpGagne = (d, indices) => Math.round(d.xp * (1 - Math.min(0.6, indices * 0.2)));

const fini = (p, id) => Boolean(p.defis[id]?.fini);
export const BADGES = [
  { id: "first-scan", nom: "First Scan", icone: "scan-search", comment: "Faire une première analyse avec un outil", ok: (p) => Object.keys(p.actions).length > 0 },
  { id: "password-master", nom: "Password Master", icone: "key-round", comment: "Réussir « Le mot de passe oublié »", ok: (p) => fini(p, "mdp") },
  { id: "link-hunter", nom: "Link Hunter", icone: "link", comment: "Réussir « Le lien suspect »", ok: (p) => fini(p, "lien") },
  { id: "hash-hunter", nom: "Hash Hunter", icone: "fingerprint", comment: "Réussir « L'empreinte mystérieuse »", ok: (p) => fini(p, "empreinte") },
  { id: "steganography-expert", nom: "Steganography Expert", icone: "image", comment: "Réussir « Le message caché »", ok: (p) => fini(p, "image") },
  { id: "qr-detective", nom: "QR Detective", icone: "qr-code", comment: "Réussir « Le QR code inconnu »", ok: (p) => fini(p, "qr") },
  { id: "crypto-beginner", nom: "Crypto Beginner", icone: "scroll-text", comment: "Réussir « Le message de César »", ok: (p) => fini(p, "cesar") },
  { id: "code-breaker", nom: "Code Breaker", icone: "lock-open", comment: "Réussir « La clé de Vigenère »", ok: (p) => fini(p, "vigenere") },
  { id: "token-reader", nom: "Token Reader", icone: "braces", comment: "Réussir « Le jeton mystérieux »", ok: (p) => fini(p, "jeton") },
  { id: "file-keeper", nom: "File Keeper", icone: "file-lock-2", comment: "Réussir « Le fichier protégé »", ok: (p) => fini(p, "fichier") },
  { id: "cyber-guardian", nom: "Cyber Guardian", icone: "shield-check", comment: "Réussir les 10 défis", ok: (p) => DEFIS.every((d) => fini(p, d.id)) },
];
export const SUCCES = [
  { id: "sans-aide", nom: "Sans filet", comment: "Finir 5 défis sans aucun indice", but: 5, compte: (p) => Object.values(p.defis).filter((d) => d.fini && !d.indices).length },
  { id: "tour", nom: "Tour du coffre", comment: "Utiliser 8 outils différents", but: 8, compte: (p) => Object.keys(p.actions).length },
  { id: "chiffreur", nom: "Bien fermé", comment: "Chiffrer 3 fichiers", but: 3, compte: (p) => p.actions["file-encryption"] || 0 },
  { id: "discret", nom: "Photo discrète", comment: "Nettoyer 3 photos", but: 3, compte: (p) => p.actions["privacy-cleaner"] || 0 },
  { id: "persevere", nom: "Persévérant", comment: "Donner 10 réponses fausses sans abandonner", but: 10, compte: (p) => p.erreurs || 0 },
];
