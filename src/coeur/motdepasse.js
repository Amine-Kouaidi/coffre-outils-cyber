// Force d'un mot de passe : combien d'essais avant de le trouver, et pourquoi.
// L'estimation vient de zxcvbn (bibliothèque reconnue), avec des dictionnaires français.
import { ZxcvbnFactory } from "@zxcvbn-ts/core";
import * as commun from "@zxcvbn-ts/language-common";
import * as francais from "@zxcvbn-ts/language-fr";
import { COURANTS, MOTS, LISTE } from "./mots.js";

const estimateur = new ZxcvbnFactory({
  graphs: commun.adjacencyGraphs,
  dictionary: { ...commun.dictionary, ...francais.dictionary, "coffre-courants": COURANTS, "coffre-mots": MOTS, "coffre-liste": LISTE },
});

// Hypothèses affichées à l'écran. Ce sont des ordres de grandeur, pas des garanties.
export const STOCKAGES = {
  md5: { nom: "MD5 (ancien, rapide)", pc: 1e9, pro: 1.3e12, note: "Le site a mal protégé ses mots de passe. C'est le pire cas." },
  sha256: { nom: "SHA-256 simple", pc: 2e8, pro: 1.75e11, note: "Trop rapide à calculer pour protéger un mot de passe." },
  bcrypt: { nom: "bcrypt, coût 10 (correct)", pc: 150, pro: 4.6e4, note: "Fait exprès pour être lent : le pirate avance beaucoup moins vite." },
};
export const MATERIEL = {
  pc: "Processeur à 8 cœurs, sans carte graphique dédiée.",
  pro: "Huit cartes graphiques haut de gamme, type RTX 4090.",
};
export const VITESSE_EN_LIGNE = 0.1; // un essai toutes les 10 secondes sur un site qui limite

export function dureeLisible(s) {
  if (s < 1) return "moins d'une seconde";
  const etapes = [["seconde", 60], ["minute", 60], ["heure", 24], ["jour", 30.44], ["mois", 12], ["an", 1000]];
  let v = s;
  for (const [nom, taille] of etapes) {
    if (v < taille) { const n = Math.floor(v); return `${n} ${nom}${n > 1 && nom !== "mois" ? "s" : ""}`; }
    v /= taille;
  }
  if (v < 1000) return `${Math.floor(v)} 000 ans`;
  if (v < 1e6) return `${Math.floor(v / 1000)} million${v >= 2000 ? "s" : ""} d'années`;
  if (v < 1.38e7) return `${Math.floor(v / 1e6)} milliard${v >= 2e6 ? "s" : ""} d'années`;
  return "plus que l'âge de l'Univers";
}

const DICOS = { passwords: "la liste des mots de passe les plus utilisés", "coffre-courants": "la liste des mots de passe les plus utilisés", firstnames: "la liste des prénoms", lastnames: "la liste des noms de famille" };
const nomDico = (n) => DICOS[n] || DICOS[n.replace(/-fr$/, "")] || "la liste des mots courants";

const reserve = (t) => (/\p{Ll}/u.test(t) ? 26 : 0) + (/\p{Lu}/u.test(t) ? 26 : 0) + (/\d/.test(t) ? 10 : 0) + (/[^\p{L}\d]/u.test(t) ? 33 : 0);
const bitsHasard = (t) => [...t].length * Math.log2(Math.max(reserve(t), 1));

// zxcvbn compte seulement 10 essais par caractère imprévisible : un mot de passe tiré au hasard
// paraîtrait bien trop faible. On compte donc la vraie réserve de caractères, et on repère les années.
function detailler(m) {
  if (m.pattern !== "bruteforce") return [{ texte: m.token, bits: Math.log2(Math.max(1, m.guesses)), explication: expliquer(m), type: m.pattern === "separator" ? "separateur" : m.pattern === "dictionary" ? "mot" : "motif" }];
  // Un morceau « au hasard » cache parfois un mot entouré de tirets : on regarde chaque bout séparément.
  const bouts = m.token.split(/([^\p{L}\d]+)/u).filter(Boolean);
  if (bouts.length > 1) return bouts.flatMap((b) => (/^[\p{L}\d]{3,}$/u.test(b) ? estimateur.check(b).sequence.flatMap(detailler) : [{ texte: b, bits: bitsHasard(b), type: "hasard", explication: null }]));
  return m.token.split(/((?:19[4-9]|20[0-4])\d)(?!\d)/).filter(Boolean).map((t) => /^(19[4-9]|20[0-4])\d$/.test(t)
    ? { texte: t, bits: Math.log2(100), type: "motif", explication: `« ${t} » ressemble à une année : il y en a à peine cent à essayer.` }
    : { texte: t, bits: bitsHasard(t), type: "hasard", explication: null });
}

// Traduit un morceau trouvé par l'estimateur en phrase simple.
function expliquer(m) {
  const t = `« ${m.token} »`;
  switch (m.pattern) {
    case "dictionary": {
      let suite = "";
      if (m.l33t && m.reversed) suite = `, écrit à l'envers et avec des remplacements (${m.matchedWord})`;
      else if (m.l33t) suite = `. Remplacer des lettres par des signes ne trompe personne : on y lit « ${m.matchedWord} »`;
      else if (m.reversed) suite = `, écrit à l'envers (${m.matchedWord})`;
      return `${t} est dans ${nomDico(m.dictionaryName)}${suite}.`;
    }
    case "spatial": return `${t} est une suite de touches voisines sur le clavier.`;
    case "repeat": return `${t} répète le même motif ${m.repeatCount} fois.`;
    case "sequence": return `${t} est une suite logique.`;
    case "wordSequence": return `${t} est une suite de mots connue.`;
    case "date": return `${t} ressemble à une date.`;
    case "regex": return m.regexName === "recentYear" ? `${t} ressemble à une année.` : null;
    default: return null;
  }
}

export function analyserMotDePasse(mdp) {
  const classes = {
    minuscules: /\p{Ll}/u.test(mdp), majuscules: /\p{Lu}/u.test(mdp), chiffres: /\d/.test(mdp), symboles: /[^\p{L}\d]/u.test(mdp),
  };
  const longueur = [...mdp].length;
  if (!mdp) return null;
  const morceaux = estimateur.check(mdp.slice(0, 200)).sequence.flatMap(detailler)
    .reduce((l, m) => { const d = l.at(-1); if (d?.type === "hasard" && m.type === "hasard") { d.texte += m.texte; d.bits = bitsHasard(d.texte); } else l.push({ ...m }); return l; }, []);
  const bitsTheoriques = bitsHasard(mdp);
  // On additionne la difficulté des morceaux, plus l'ordre dans lequel les assembler.
  let bits = morceaux.reduce((n, m) => n + m.bits, 0);
  for (let i = 2; i <= morceaux.length; i++) bits += Math.log2(i);
  bits = Math.max(0, Math.min(bits, bitsTheoriques));
  const essais = 2 ** Math.min(bits, 1000);

  const faiblesses = [...new Set(morceaux.map((m) => m.explication).filter(Boolean))];
  const nbMots = morceaux.filter((m) => m.type === "mot").length;

  const conseils = [];
  if (longueur < 14) conseils.push(`Visez au moins 14 caractères : il en manque ${14 - longueur}.`);
  if (faiblesses.length && nbMots < 5) conseils.push("Évitez les mots, prénoms, dates et suites de touches : ce sont les premiers essais.");
  if (morceaux.some((m) => m.type === "mot") && nbMots < 6) conseils.push("Une phrase de passe marche bien avec 6 mots ou plus, tirés au hasard et sans lien entre eux.");
  if (bitsTheoriques - bits > 25) conseils.push("Il paraît compliqué, mais il est construit avec des morceaux connus. Le générateur fera mieux.");
  if (bits >= 60 && !conseils.length) conseils.push("Gardez-le pour un seul site, et activez la double authentification.");
  else conseils.push("Un gestionnaire de mots de passe évite de devoir le retenir.");

  const niveau = bits < 28 ? 0 : bits < 45 ? 1 : bits < 60 ? 2 : bits < 78 ? 3 : 4;
  const nom = ["Très faible", "Faible", "Moyen", "Solide", "Très solide"][niveau];
  return { longueur, classes, essais, bits, bitsTheoriques, morceaux, faiblesses, conseils, niveau, nom };
}

// En moyenne, on trouve à la moitié des essais.
export const temps = (essais, vitesse) => dureeLisible(essais / 2 / vitesse);
