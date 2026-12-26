// Découpe une adresse et cherche les pièges. On ne visite jamais le lien.
import { parse } from "tldts";
import punycode from "punycode/punycode.js";

const { toUnicode } = punycode;

const MARQUES = { paypal: "paypal.com", amazon: "amazon.fr", netflix: "netflix.com", microsoft: "microsoft.com", apple: "apple.com", google: "google.com", facebook: "facebook.com", instagram: "instagram.com", whatsapp: "whatsapp.com", laposte: "laposte.fr", colissimo: "colissimo.fr", chronopost: "chronopost.fr", ameli: "ameli.fr", impots: "impots.gouv.fr", antai: "antai.gouv.fr", vinted: "vinted.fr", leboncoin: "leboncoin.fr", creditagricole: "credit-agricole.fr", boursobank: "boursobank.com", steam: "steampowered.com", steamcommunity: "steamcommunity.com", discord: "discord.com", linkedin: "linkedin.com", tiktok: "tiktok.com", snapchat: "snapchat.com", spotify: "spotify.com", youtube: "youtube.com", github: "github.com", orange: "orange.fr", bnpparibas: "bnpparibas.fr", labanquepostale: "labanquepostale.fr", revolut: "revolut.com", binance: "binance.com", mondialrelay: "mondialrelay.fr", dhl: "dhl.com", ups: "ups.com", fedex: "fedex.com", telegram: "telegram.org", dropbox: "dropbox.com", adobe: "adobe.com", roblox: "roblox.com" };
const VRAIS = new Set([...Object.values(MARQUES), "paypal.fr", "amazon.com", "amazon.de", "amazon.es", "amazon.it", "amazon.co.uk", "amazonaws.com", "live.com", "office.com", "microsoftonline.com", "icloud.com", "google.fr", "googleapis.com", "vinted.com", "laposte.net", "discord.gg", "netflix.net", "youtu.be", "dhl.fr", "fedex.com", "orange.com", "spotify.link", "telegram.me", "t.me"]);
const RACCOURCIS = new Set("bit.ly tinyurl.com t.co is.gd cutt.ly rb.gy ow.ly tiny.cc shorturl.at buff.ly urlz.fr lnkd.in rebrand.ly goo.gl v.gd".split(" "));
const FINS_LOUCHES = new Set("top xyz icu tk ml ga cf gq click work buzz rest zip mov cam sbs cfd lol quest bond monster".split(" "));
const PIEGES = "login signin verif secure securite compte account connexion paiement payment amende livraison wallet update confirm remboursement facture urgent suspendu unlock".split(" ");
const EXECUTABLES = /\.(exe|msi|scr|bat|cmd|ps1|vbs|js|jar|apk|iso|img|hta|lnk|dmg|docm|xlsm)$/i;
const SENSIBLES = [
  [/^(pass(word|wd)?|pwd|mdp|motdepasse|secret|pin|code_?secret)$/i, "un mot de passe ou un secret"],
  [/^(.*_?token|jwt|auth|authorization|session(_?id)?|sid|sess|phpsessid|jsessionid|ticket)$/i, "une clé de connexion"],
  [/^(api_?key|key|cle|apikey|client_secret|signature|sig)$/i, "une clé d'accès"],
  [/^(e?mail|courriel|user(name)?|login|identifiant|tel|phone|mobile|nom|name|iban|carte|card)$/i, "une donnée personnelle"],
];
const REDIRECTIONS = /^(url|u|next|redirect(_?(uri|url|to))?|return(_?(to|url))?|continue|dest(ination)?|goto|target|link)$/i;

export const ROLES = {
  protocole: ["Protocole", "La façon de parler au site. « https » chiffre l'échange, mais un site d'arnaque peut aussi l'avoir."],
  identifiants: ["Identifiants", "Tout ce qui est avant le @ est ignoré pour choisir le site. C'est un piège très utilisé."],
  sousdomaine: ["Sous-domaine", "Choisi librement par le propriétaire du domaine. « paypal.site.com » appartient à site.com, pas à PayPal."],
  domaine: ["Domaine principal", "La partie la plus importante : avec l'extension, elle dit à qui appartient vraiment le site."],
  extension: ["Extension", "La fin du nom : .fr, .com… Certaines sont très peu chères et reviennent souvent dans les arnaques."],
  ip: ["Adresse IP", "Un numéro de machine au lieu d'un nom. Un vrai site public n'envoie presque jamais ce genre de lien."],
  port: ["Port", "La porte d'entrée sur le serveur. D'habitude 443 pour https et 80 pour http, et on ne l'écrit pas."],
  chemin: ["Chemin", "La page demandée sur le site, comme un dossier dans un ordinateur."],
  parametres: ["Paramètres", "Des informations envoyées au site, après le « ? » : une recherche, un numéro, parfois un secret."],
  fragment: ["Fragment", "Un endroit précis dans la page. Il reste dans le navigateur et n'est pas envoyé au serveur."],
};

function distance(a, b) {
  let avant = Array.from({ length: b.length + 1 }, (_, i) => i), avant2 = null;
  for (let i = 1; i <= a.length; i++) {
    const l = [i];
    for (let j = 1; j <= b.length; j++) {
      l[j] = Math.min(avant[j] + 1, l[j - 1] + 1, avant[j - 1] + (a[i - 1] !== b[j - 1]));
      if (avant2 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) l[j] = Math.min(l[j], avant2[j - 2] + 1); // deux lettres inversées
    }
    avant2 = avant; avant = l;
  }
  return avant[b.length];
}
// Lettres d'autres alphabets qui ressemblent aux nôtres
const SOSIES = { а: "a", е: "e", о: "o", р: "p", с: "c", у: "y", х: "x", і: "i", ј: "j", ѕ: "s", ԁ: "d", ɡ: "g", ӏ: "l", һ: "h", ո: "n", α: "a", ο: "o", ν: "v", ι: "i", κ: "k", ρ: "p", τ: "t", υ: "u", ı: "i", ł: "l", ø: "o" };
const squelette = (t) => Array.from(t.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), (c) => SOSIES[c] || c).join("")
  .replace(/0/g, "o").replace(/1/g, "l").replace(/3/g, "e").replace(/5/g, "s").replace(/4/g, "a").replace(/rn/g, "m").replace(/vv/g, "w");

function trouverMarque(hote, domaine) {
  const nom = domaine.split(".")[0];
  for (const mot of hote.split(/[.\-_]/).filter(Boolean)) {
    const s = squelette(mot);
    for (const m of Object.keys(MARQUES)) {
      if (mot === m || (m.length >= 6 && mot.includes(m))) return { marque: m, comment: "utilise le nom" };
      if (s === squelette(m) || (m.length >= 6 && s.includes(squelette(m)))) return { marque: m, comment: "imite l'écriture" };
    }
  }
  const colle = squelette(nom.replace(/[-_]/g, ""));
  for (const m of Object.keys(MARQUES)) {
    if (m.length >= 6 && colle.includes(squelette(m))) return { marque: m, comment: "utilise le nom" };
    if (m.length >= 6 && Math.abs(colle.length - m.length) <= 1 && distance(colle, squelette(m)) === 1) return { marque: m, comment: "ressemble, à une lettre près, au nom" };
  }
  return null;
}
const decoder = (t) => { try { return decodeURIComponent(t.replace(/\+/g, " ")); } catch { return t; } };

export function analyserLien(brut) {
  const texte = brut.trim();
  if (!texte) return null;
  if (texte.length > 8000) return { erreur: "Cette adresse est trop longue (8 000 caractères maximum)." };
  const signals = [];
  const dire = (gravite, titre, detail) => signals.push({ gravite, titre, detail });

  // Schémas qui ne mènent pas à un site
  const schema = /^([a-z][a-z0-9+.-]*):(?!\d+(?:[/?#]|$))/i.exec(texte)?.[1].toLowerCase();
  if (schema && !["http", "https"].includes(schema)) {
    if (["javascript", "data", "vbscript"].includes(schema)) dire("fort", `Lien « ${schema}: »`, "Il ne mène pas à un site : il lance du code ou affiche une fausse page. N'ouvrez jamais ça.");
    else if (schema === "file") dire("moyen", "Lien vers un fichier", "Il pointe vers un fichier de l'ordinateur ou du réseau.");
    else dire("info", `Lien « ${schema}: »`, "Il ouvre une application au lieu d'un site web.");
    return conclure({ type: "autre", schema, parties: [{ role: "protocole", texte: texte.slice(0, schema.length + 1) }, { role: "chemin", texte: texte.slice(schema.length + 1) }], parametres: [], signals });
  }

  const m = /^(https?:[/\\]{0,3})?([^/\\?#]*)([^?#]*)(\?[^#]*)?(#[\s\S]*)?$/i.exec(texte);
  let u;
  try { u = new URL(m && m[1] ? texte : "http://" + texte.replace(/^\/\//, "")); } catch { return { erreur: "Cette adresse est mal écrite : un navigateur ne pourrait pas l'ouvrir." }; }
  const [, proto = "", autorite, chemin, requete = "", fragment = ""] = m;
  const arobase = autorite.lastIndexOf("@");
  const identifiants = arobase >= 0 ? autorite.slice(0, arobase + 1) : "";
  const reste = autorite.slice(arobase + 1);
  const mp = /^(\[[^\]]*\]|[^:]*)(:\d*)?$/.exec(reste) || [0, reste, ""];
  const hoteEcrit = mp[1], port = mp[2] || "";
  const hoteReel = u.hostname; // ce que le navigateur utilisera vraiment
  const hoteLisible = toUnicode(hoteReel);
  const infos = parse(hoteReel, { allowPrivateDomains: true });
  const ip = Boolean(infos.isIp);
  if (!ip && !hoteReel.includes(".") && hoteReel !== "localhost") return { erreur: "Ce n'est pas une adresse web : il manque un nom de site comme exemple.fr." };

  const meme = hoteEcrit.toLowerCase() === hoteReel || hoteEcrit.toLowerCase().normalize("NFC") === hoteLisible;
  const hoteMontre = meme ? hoteEcrit : hoteLisible;
  const parties = [];
  const ajouter = (role, t) => t && parties.push({ role, texte: t });
  ajouter("protocole", proto);
  ajouter("identifiants", identifiants);
  if (ip) ajouter("ip", hoteMontre);
  else {
    const morceaux = hoteMontre.replace(/\.$/, "").split(".");
    const nbExt = (infos.publicSuffix || "").split(".").filter(Boolean).length;
    const ext = nbExt && nbExt < morceaux.length ? morceaux.splice(-nbExt) : [];
    const dom = morceaux.pop();
    ajouter("sousdomaine", morceaux.length ? morceaux.join(".") + "." : "");
    ajouter("domaine", dom);
    ajouter("extension", ext.length ? "." + ext.join(".") : "");
  }
  ajouter("port", port);
  ajouter("chemin", chemin);
  ajouter("parametres", requete);
  ajouter("fragment", fragment);

  const domaine = ip ? hoteReel : infos.domain || hoteReel;
  const domaineLisible = toUnicode(domaine);
  const officiel = VRAIS.has(domaine) || VRAIS.has(hoteReel.replace(/^www\./, "")) || domaine.endsWith(".gouv.fr") || hoteReel.endsWith(".gouv.fr");

  if (identifiants) dire("fort", "Piège avec un @", `Le navigateur ignore « ${identifiants.slice(0, -1).slice(0, 60)} ». Vous iriez sur ${hoteLisible}.`);
  if (!meme) dire("moyen", "Adresse déguisée", `Écrite « ${hoteEcrit.slice(0, 80)} », elle mène en réalité à ${hoteReel}.`);
  if (/\\/.test(autorite + chemin) || /^https?:[/\\]*\\/i.test(texte)) dire("moyen", "Barre inversée", "Un « \\ » dans une adresse sert souvent à tromper les filtres.");
  if (ip) {
    const prive = /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(hoteReel) || hoteReel === "[::1]";
    dire(prive ? "info" : "fort", "Adresse IP au lieu d'un nom", prive ? "Elle désigne votre propre réseau (box, imprimante, appareil local)." : "Un service public utilise un nom de site, pas un numéro.");
  }
  if (!officiel && !ip) {
    const trouve = trouverMarque(hoteLisible.slice(0, hoteLisible.length - toUnicode(infos.publicSuffix || "").length), domaineLisible);
    if (trouve) dire("fort", `Se fait passer pour ${MARQUES[trouve.marque]} ?`, `L'adresse ${trouve.comment} de cette marque, mais elle appartient à ${domaineLisible}.`);
  }
  if (hoteReel.includes("xn--")) {
    const alphabets = ["Latin", "Cyrillic", "Greek", "Armenian"].filter((a) => new RegExp(`\\p{Script=${a}}`, "u").test(domaineLisible.split(".")[0]));
    if (alphabets.length > 1) dire("fort", "Mélange d'alphabets", `« ${domaineLisible} » mélange des lettres de plusieurs alphabets qui se ressemblent. Vrai nom : ${domaine}.`);
    else dire("moyen", "Lettres spéciales dans le nom", `« ${domaineLisible} » s'écrit en réalité ${domaine}. C'est permis, mais regardez bien chaque lettre.`);
  }
  if (/[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u00ad]/.test(texte)) dire("fort", "Caractères invisibles", "L'adresse contient des caractères qu'on ne voit pas.");
  if (RACCOURCIS.has(domaine)) dire("moyen", "Lien raccourci", "Impossible de savoir où il mène sans le visiter. Cet outil ne le visite pas.");
  const fin = domaine.split(".").pop();
  if (!officiel && FINS_LOUCHES.has(fin)) dire("moyen", `Extension .${fin}`, "Peu chère et souvent vue dans les arnaques. Ce n'est pas une preuve à elle seule.");
  if (infos.isPrivate && infos.domain) dire("info", "Page hébergée chez un service", `N'importe qui peut créer une page sur ${infos.publicSuffix}.`);
  const nbSous = ip ? 0 : (infos.subdomain || "").split(".").filter(Boolean).length;
  if (nbSous >= 3) dire("moyen", "Beaucoup de sous-domaines", `Il y en a ${nbSous}. Cela sert souvent à repousser le vrai nom hors de l'écran.`);
  if (!officiel && !ip && (domaineLisible.match(/-/g) || []).length >= 3) dire("moyen", "Beaucoup de tirets", "Les noms à rallonge avec des tirets sont fréquents dans les arnaques.");
  if (!officiel) {
    const mots = PIEGES.filter((x) => (hoteReel + u.pathname).toLowerCase().includes(x)).slice(0, 5);
    if (mots.length) dire(mots.length > 1 || PIEGES.some((x) => domaine.includes(x)) ? "moyen" : "info", "Mots qui mettent la pression", `L'adresse contient : ${mots.join(", ")}.`);
  }
  if (/^http:/i.test(proto)) dire(ip ? "info" : "moyen", "Pas de HTTPS", "L'échange n'est pas chiffré : on peut le lire ou le modifier en route.");
  if (port && !["", "80", "443"].includes(port.slice(1))) dire("moyen", `Port inhabituel ${port}`, "Un site public n'utilise presque jamais un autre port que 443 ou 80.");
  if (EXECUTABLES.test(u.pathname)) dire("moyen", "Téléchargement direct", `Le lien pointe vers un fichier ${u.pathname.match(EXECUTABLES)[0]}, capable de lancer du code.`);
  if (/%[0-9a-f]{2}/i.test(chemin) && /%(2e|2f|5c|00|25)/i.test(chemin)) dire("moyen", "Codage étrange dans le chemin", "Des signes comme / ou . y sont cachés sous forme de code.");
  if (texte.length > 250) dire("info", "Adresse très longue", `${texte.length} caractères. Le vrai nom de site peut passer inaperçu.`);

  const parametres = [...u.searchParams].slice(0, 100).map(([nom, valeur]) => {
    const sensible = SENSIBLES.find(([r]) => r.test(nom))?.[1] || (/^eyJ[\w-]+\.eyJ/.test(valeur) ? "un jeton JWT" : /^[^@\s]+@[^@\s]+\.\w+$/.test(valeur) ? "une adresse e-mail" : "");
    const redirige = REDIRECTIONS.test(nom) && /^(https?:)?\/\//i.test(decoder(valeur));
    return { nom, valeur, sensible, redirige };
  });
  for (const p of parametres) {
    if (p.sensible) dire("moyen", `Paramètre « ${p.nom.slice(0, 40)} »`, `Il contient peut-être ${p.sensible}. Il restera dans l'historique : ne partagez pas ce lien.`);
    if (p.redirige) dire("moyen", `Redirection par « ${p.nom.slice(0, 40)} »`, `Le lien peut vous envoyer ensuite vers ${p.valeur.slice(0, 90)}`);
  }
  return conclure({ type: "web", href: u.href, sansProtocole: !proto, parties, domaine: domaineLisible, hote: hoteReel, ip, officiel, parametres, signals });
}

const ORDRE = { fort: 0, moyen: 1, info: 2 };
function conclure(r) {
  r.signals.sort((a, b) => ORDRE[a.gravite] - ORDRE[b.gravite]);
  const forts = r.signals.filter((s) => s.gravite === "fort").length, moyens = r.signals.filter((s) => s.gravite === "moyen").length;
  r.niveau = forts ? "eleve" : moyens >= 3 ? "eleve" : moyens ? "vigilance" : "aucun";
  r.verdict = { eleve: "Plusieurs signes d'arnaque", vigilance: "À regarder de près", aucun: "Aucun signe trouvé dans l'adresse" }[r.niveau];
  if (r.niveau === "eleve" && forts + moyens === 1) r.verdict = "Signe d'arnaque important";
  return r;
}
