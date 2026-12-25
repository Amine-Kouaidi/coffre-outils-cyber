// Force d'un mot de passe : on compte combien d'essais il faut pour le trouver.

// Les plus utilises (en France et dans le monde)
const COURANTS = "123456 123456789 azerty azertyuiop qwerty password motdepasse 12345678 loulou 000000 111111 123123 1234567 1234567890 doudou marseille chouchou soleil bonjour jetaime coucou admin iloveyou nicolas camille chocolat princesse julien thomas alexandre football dragon monkey letmein welcome abc123 abcdef secret master superman batman pokemon naruto minecraft fortnite psg olympique paris lyon france bienvenue changeme root toor test invite p@ssw0rd passw0rd qwertyuiop 654321 666666 sunshine shadow".split(" ");
// Mots simples que les pirates essaient en premier
const MOTS = "amour maison chat chien soleil lune ete hiver printemps automne voiture famille maman papa bebe noel vacances ecole musique danse foot rugby tennis basket equipe avignon toulon nice bordeaux toulouse maroc algerie tunisie amine karim lucas hugo lea emma manon sarah theo enzo nathan pierre marie antoine maxime quentin ordinateur internet facebook google instagram snapchat tiktok netflix amazon cyber hacker pirate linux windows python golang janvier fevrier mars avril juin juillet aout septembre octobre novembre decembre love baby angel star king queen house summer winter tiger eagle money happy lucky prince".split(" ");
const CLAVIER = ["azertyuiop", "qsdfghjklm", "wxcvbn", "qwertyuiop", "asdfghjkl", "zxcvbnm", "abcdefghijklmnopqrstuvwxyz", "01234567890"];

// a -> @, e -> 3... les pirates connaissent ces astuces
const sansAstuce = (m) => m.toLowerCase().replace(/[@4]/g, "a").replace(/3/g, "e").replace(/[1!]/g, "i").replace(/0/g, "o").replace(/[$5]/g, "s").replace(/7/g, "t");

function analyserMotDePasse(mdp) {
  const raisons = [];
  const bas = mdp.toLowerCase();
  if (COURANTS.includes(bas) || COURANTS.includes(sansAstuce(mdp))) {
    return { essais: 100, raisons: ["Il est dans la liste des mots de passe les plus utilisés."] };
  }

  // On coupe le mot de passe en morceaux faciles et on multiplie les essais
  let essais = 1;
  let i = 0;
  let hasard = 0; // caracteres vraiment imprevisibles
  const dejaDit = new Set();
  const dire = (t) => { if (!dejaDit.has(t)) { dejaDit.add(t); raisons.push(t); } };

  while (i < mdp.length) {
    const reste = mdp.slice(i), resteBas = bas.slice(i), resteClair = sansAstuce(reste);
    let taille = 0;

    // 1. un mot connu
    const mot = [...COURANTS, ...MOTS].filter((m) => m.length >= 4 && (resteBas.startsWith(m) || resteClair.startsWith(m)))
      .sort((a, b) => b.length - a.length)[0];
    if (mot) {
      taille = mot.length;
      essais *= 3000 * (reste.slice(0, taille) === mot ? 1 : 6); // majuscules ou astuces : un peu mieux
      dire(`« ${reste.slice(0, taille)} » est un mot que les pirates testent en premier.`);
    }
    // 1 bis. un mot de la liste du generateur (LISTE est dans outils.js)
    if (!taille) {
      const autre = LISTE.filter((m) => resteBas.startsWith(m)).sort((a, b) => b.length - a.length)[0];
      if (autre) {
        taille = autre.length;
        essais *= LISTE.length;
        dire("Il contient des mots simples : c'est solide seulement s'il y en a au moins 6, choisis au hasard.");
      }
    }
    // 2. une annee
    if (!taille && /^(19[4-9]\d|20[0-3]\d)/.test(reste)) {
      taille = 4;
      essais *= 100;
      dire(`« ${reste.slice(0, 4)} » ressemble à une année.`);
    }
    // 3. une suite du clavier (azerty, 1234, abcd), dans les deux sens
    if (!taille) {
      for (const l of CLAVIER) {
        for (const suite of [l, [...l].reverse().join("")]) {
          let n = 0;
          const depart = suite.indexOf(resteBas[0]);
          while (depart >= 0 && depart + n < suite.length && suite[depart + n] === resteBas[n]) n++;
          if (n >= 3 && n > taille) taille = n;
        }
      }
      if (taille) { essais *= 40 * taille; dire(`« ${reste.slice(0, taille)} » est une suite facile.`); }
    }
    // 4. le meme caractere repete
    if (!taille) {
      const m = /^(.)\1{2,}/.exec(reste);
      if (m) { taille = m[0].length; essais *= 90 * taille; dire(`« ${m[0]} » : le même caractère répété.`); }
    }
    // 5. sinon : un caractere au hasard
    if (!taille) {
      const c = mdp[i];
      essais *= /\d/.test(c) ? 10 : /[a-z]/.test(c) ? 26 : /[A-Z]/.test(c) ? 52 : 80;
      hasard++;
      taille = 1;
    }
    i += taille;
  }
  if (mdp.length < 12) dire("Il est court : vise au moins 14 caractères.");
  if (!raisons.length) dire(hasard > 0 ? "Pas de mot connu ni de suite facile." : "Plusieurs morceaux, c'est bien.");
  return { essais, raisons };
}

// Transforme des secondes en texte lisible
function dureeLisible(s) {
  if (s < 1) return "tout de suite";
  const unites = [["seconde", 60], ["minute", 60], ["heure", 24], ["jour", 30], ["mois", 12], ["an", 1000]];
  let v = s;
  for (const [nom, taille] of unites) {
    if (v < taille) {
      const n = Math.floor(v);
      return `${n} ${nom}${n > 1 && nom !== "mois" ? "s" : ""}`;
    }
    v /= taille;
  }
  if (v < 1000) return `${Math.floor(v)} 000 ans`;
  if (v < 1e6) return `${Math.floor(v / 1000)} million${v >= 2000 ? "s" : ""} d'années`;
  return "plus vieux que la Terre";
}
