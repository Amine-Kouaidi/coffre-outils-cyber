// ---------- Generateur ----------
const LISTE = "abeille abricot acier agneau aigle aiguille algue alpage amande ananas ancre antenne aquarelle arbre argile armoire asperge atelier aubergine aurore avion avocat bague balai balcon baleine ballon bambou banane banquise barque bassin bateau berger betterave biscuit bison blaireau bocal boussole bouton branche brique brochet brume buffle bureau cabane cactus cadenas cahier caillou calamar canard canoe capuche caravane carotte cascade casque castor cerise chaise chameau chapeau charbon chaussette chemise cheval chouette cigale citron citrouille clairon clavier cloche clou cobra coffre colline comete compas concombre copeau coquillage corail corbeau cornichon coton couloir couteau crabe crayon crevette crocodile cuivre cygne dattier dauphin desert diamant dindon domino dragee dune ecaille echarpe echelle eclair ecureuil elan elephant enclume epice epinard eponge erable escargot etang etoile etrier eventail falaise fanfare farine faucon fenouil ferme figue flamant flocon flute foret forge fougere fourchette fourmi fraise framboise fromage fusee galet gant gazelle genou geyser girafe glacier goeland gondole gorille goudron graine grange granit grenouille griffe grillon grotte guitare hamac hamster hareng haricot harpe herisson hibou homard horloge huitre iguane iris ivoire jardin jaguar jonquille jument kayak kiwi koala lagon laine lampe lanterne lavande lezard libellule lierre limace lionne loutre lucarne lutin luzerne magnolia mandarine manege marais marbre marmotte marteau melon menhir menthe merle meteore miel mimosa miroir moineau montgolfiere mouette moulin mousse mouton murene muraille myrtille navet neige nuage oasis ocean olive ombrelle opale orage orchidee orque ortie otarie oursin palmier panda panier panthere papaye papillon parapluie parasol pasteque patate pelican peuplier phare phoque piano pieuvre pigeon pinceau pingouin piment pirogue pivoine planete plume poireau poivre pomme poterie poulpe prairie prune puzzle pyramide quartz radeau radis raisin raquette renard requin riviere rocher romarin roseau roue ruche rubis sabre sapin sardine saturne saumon savane savon scarabee scooter serrure silex sirop sorbet souris spatule stylo sucre tambour tamis tapis taureau tempete terrier theiere thon tigre toboggan tomate tonneau torche tortue toucan tournesol tracteur trefle trompette tulipe turbine valise vallon vanille vautour velours verger violon voilier volcan wagon yaourt zebre zeste".split(" ");

// Nombre au hasard entre 0 et max-1, sans tricher (le % simple favorise les petits)
function auHasard(max) {
  const limite = Math.floor(2 ** 32 / max) * max;
  const t = new Uint32Array(1);
  do crypto.getRandomValues(t); while (t[0] >= limite);
  return t[0] % max;
}
const choisir = (liste) => liste[auHasard(liste.length)];

function genererPhrase(n) {
  const mots = Array.from({ length: n }, () => choisir(LISTE));
  const place = auHasard(n);
  mots[place] = mots[place][0].toUpperCase() + mots[place].slice(1) + auHasard(100);
  return { texte: mots.join("-"), bits: n * Math.log2(LISTE.length) + Math.log2(n * 100) };
}
function genererHasard(n, symboles) {
  // pas de l, I, 1, O, 0 : on les confond
  let lettres = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  if (symboles) lettres += "!@#$%&*+-_=?.:";
  return { texte: Array.from({ length: n }, () => choisir(lettres)).join(""), bits: n * Math.log2(lettres.length) };
}

// ---------- Liens ----------
const MARQUES = { paypal: "paypal.com", amazon: "amazon.fr", netflix: "netflix.com", microsoft: "microsoft.com", apple: "apple.com", google: "google.com", facebook: "facebook.com", instagram: "instagram.com", whatsapp: "whatsapp.com", laposte: "laposte.fr", colissimo: "colissimo.fr", chronopost: "chronopost.fr", ameli: "ameli.fr", impots: "impots.gouv.fr", antai: "antai.gouv.fr", vinted: "vinted.fr", leboncoin: "leboncoin.fr", creditagricole: "credit-agricole.fr", boursobank: "boursobank.com", steam: "steampowered.com", discord: "discord.com", linkedin: "linkedin.com" };
const VRAIS = new Set([...Object.values(MARQUES), "paypal.fr", "amazon.com", "live.com", "office.com", "microsoftonline.com", "icloud.com", "google.fr", "steamcommunity.com", "vinted.com", "laposte.net", "github.com", "discord.gg"]);
const RACCOURCIS = new Set(["bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "rb.gy", "ow.ly", "tiny.cc"]);
const FINS_LOUCHES = new Set("top xyz icu tk ml ga cf gq click work buzz rest zip mov cam sbs cfd".split(" "));
const DOUBLES = new Set(["co.uk", "co.jp", "com.br", "com.au", "gouv.fr", "com.fr"]);

function domaine(hote) {
  const m = hote.split(".");
  return m.slice(DOUBLES.has(m.slice(-2).join(".")) ? -3 : -2).join(".");
}

function analyserLien(texte) {
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(texte) ? texte : "http://" + texte); } catch { return null; }
  const hote = u.hostname, ip = /^[\d.]+$/.test(hote) || hote.startsWith("[");
  if (!/^https?:$/.test(u.protocol) || (!hote.includes(".") && !ip)) return null;
  const dom = ip ? hote : domaine(hote), raisons = [];
  let points = 0;
  const ajouter = (p, t) => { points += p; raisons.push(t); };

  if (u.username) ajouter(50, `Piège avec @ : tout ce qui est avant est ignoré, tu irais sur ${hote}.`);
  const officiel = VRAIS.has(dom) || hote.endsWith(".gouv.fr");
  if (!officiel) {
    const propre = hote.replace(/0/g, "o").replace(/1/g, "l").replace(/3/g, "e").replace(/5/g, "s").replace(/rn/g, "m").replace(/vv/g, "w");
    // on coupe aux points et tirets, pour ne pas confondre "pineapple" et "apple"
    const marque = Object.keys(MARQUES).find((m) => (hote + "." + propre).split(/[.\-_]/).some((mot) => mot === m || (m.length >= 6 && mot.includes(m))));
    if (marque) ajouter(60, `Imite ${marque} : le vrai site est ${MARQUES[marque]}, pas ${dom}.`);
    if (ip) ajouter(45, "Adresse IP au lieu d'un nom de site.");
    if (hote.includes("xn--")) ajouter(40, "Lettres spéciales qui peuvent imiter un autre nom.");
    if (RACCOURCIS.has(dom)) ajouter(35, "Lien raccourci : on ne voit pas où il mène.");
    if (FINS_LOUCHES.has(dom.split(".").pop())) ajouter(25, `Les adresses en .${dom.split(".").pop()} servent souvent à des arnaques.`);
    if (!ip && hote.split(".").length > 4) ajouter(20, "Beaucoup de sous-domaines, souvent pour cacher le vrai site.");
    const mots = ["login", "signin", "verif", "secure", "compte", "account", "connexion", "paiement", "amende", "livraison", "wallet"].filter((m) => u.href.toLowerCase().includes(m));
    if (mots.length) ajouter(Math.min(24, mots.length * 12), "Mots pièges : " + mots.join(", ") + ".");
  }
  if (u.protocol === "http:" && /^http:/i.test(texte)) ajouter(10, "Pas de HTTPS : la connexion n'est pas chiffrée.");
  return { u, dom, officiel, points: Math.min(100, points), raisons };
}

// ---------- Hash ----------
const enHex = (octets) => [...new Uint8Array(octets)].map((o) => o.toString(16).padStart(2, "0")).join("");

