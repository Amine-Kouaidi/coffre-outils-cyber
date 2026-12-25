const $ = (id) => document.getElementById(id);
function balise(nom, texte, classe) {
  const e = document.createElement(nom);
  if (texte !== undefined) e.textContent = texte;
  if (classe) e.className = classe;
  return e;
}
function copier(texte, bouton) {
  const avant = bouton.dataset.nom || (bouton.dataset.nom = bouton.textContent);
  navigator.clipboard.writeText(texte).then(() => "Copié", () => "Échec").then((t) => {
    bouton.textContent = t;
    setTimeout(() => (bouton.textContent = avant), 1200);
  });
}

// ---------- Navigation ----------
const OUTILS = ["mdp", "generer", "lien", "hash", "base64"];
function ouvrir(nom) {
  if (!OUTILS.includes(nom)) nom = "mdp";
  OUTILS.forEach((o) => ($(o).hidden = o !== nom));
  document.querySelectorAll("nav button").forEach((b) => b.toggleAttribute("aria-current", b.dataset.outil === nom));
  history.replaceState(null, "", "#" + nom);
}
document.querySelectorAll("nav button").forEach((b) => (b.onclick = () => ouvrir(b.dataset.outil)));

// ---------- Mot de passe ----------
function testerMdp() {
  const mdp = $("mdp-texte").value;
  $("mdp-table").hidden = !mdp;
  $("mdp-raisons").replaceChildren();
  const barres = [...document.querySelectorAll(".jauge i")];
  barres.forEach((b) => (b.style.background = ""));
  if (!mdp) { $("mdp-temps").textContent = "Écris un mot de passe"; $("mdp-temps").className = "gros"; return; }

  const { essais, raisons } = analyserMotDePasse(mdp);
  // en moyenne on trouve a la moitie des essais
  const temps = (vitesse) => dureeLisible(essais / 2 / vitesse);
  $("t-site").textContent = temps(0.1);
  $("t-lent").textContent = temps(2e4);
  $("t-vite").textContent = temps(1e11);
  const bits = Math.log2(essais);
  const niveau = bits < 30 ? 1 : bits < 45 ? 2 : bits < 60 ? 3 : bits < 78 ? 4 : 5;
  const couleur = niveau <= 2 ? "mal" : niveau === 3 ? "moyen" : "bien";
  barres.slice(0, niveau).forEach((b) => (b.style.background = `var(--${couleur === "bien" ? "menthe" : couleur})`));
  $("mdp-temps").textContent = temps(1e11);
  $("mdp-temps").className = "gros " + couleur;
  $("mdp-raisons").append(...raisons.map((r) => balise("li", r, r.startsWith("Pas de") || r.endsWith("bien.") ? "bon" : "")));
}
$("mdp-texte").oninput = testerMdp;
$("mdp-voir").onclick = () => {
  const cache = $("mdp-texte").type === "password";
  $("mdp-texte").type = cache ? "text" : "password";
  $("mdp-voir").textContent = cache ? "Cacher" : "Voir";
};

// ---------- Generateur ----------
const genre = () => document.querySelector("[name=genre]:checked").value;
function generer() {
  const n = +$("gen-taille").value;
  const r = genre() === "phrase" ? genererPhrase(n) : genererHasard(n, $("gen-symboles").checked);
  $("gen-nb").textContent = genre() === "phrase" ? `${n} mots` : `${n} caractères`;
  $("gen-sortie").replaceChildren(...[...r.texte].map((c) => balise("span", c, /\d/.test(c) ? "c" : /[a-z]/i.test(c) ? "" : "s")));
  $("gen-force").textContent = `${Math.floor(r.bits)} bits, cassé en : ${dureeLisible(2 ** (r.bits - 1) / 1e11)}`;
}
function reglerGenre() {
  const phrase = genre() === "phrase", t = $("gen-taille");
  [t.min, t.max, t.value] = phrase ? [4, 10, 7] : [10, 40, 18];
  $("gen-ligne-symboles").hidden = phrase;
  generer();
}
document.querySelectorAll("[name=genre]").forEach((r) => (r.onchange = reglerGenre));
$("gen-taille").oninput = $("gen-symboles").onchange = $("gen-autre").onclick = generer;
$("gen-copier").onclick = (e) => copier($("gen-sortie").textContent, e.target);

// ---------- Lien ----------
function testerLien() {
  const texte = $("lien-texte").value.trim(), v = $("lien-verdict");
  $("lien-raisons").replaceChildren();
  $("lien-decoupe").replaceChildren();
  v.className = "gros";
  if (!texte) { v.textContent = "Colle un lien"; return; }
  const r = analyserLien(texte);
  if (!r) { v.textContent = "Ce n'est pas un lien web"; return; }
  // on montre en jaune la seule partie qui compte : le vrai domaine
  const hote = r.u.hostname;
  $("lien-decoupe").append(r.u.protocol + "//" + (r.u.username ? r.u.username + "@" : "") + hote.slice(0, hote.length - r.dom.length), balise("b", r.dom), r.u.pathname + r.u.search);
  [v.textContent, v.className] = r.points >= 60 ? ["Dangereux", "gros mal"] : r.points >= 30 ? ["Suspect", "gros moyen"]
    : r.officiel ? ["Site officiel connu", "gros bien"] : ["Rien de louche", "gros bien"];
  $("lien-raisons").append(...r.raisons.map((t) => balise("li", t)));
}
$("lien-texte").oninput = testerLien;

// ---------- Hash ----------
let empreintes = {}, dernier = 0;
async function calculer(octets) {
  const numero = ++dernier;
  const r = await toutesEmpreintes(octets);
  if (numero !== dernier) return; // un calcul plus recent est parti
  empreintes = r;
  $("hash-liste").replaceChildren(...Object.entries(r).map(([nom, val]) => {
    const d = balise("div", undefined, "emp"), b = balise("button", "Copier");
    b.onclick = () => copier(val, b);
    d.append(balise("b", nom), balise("code", val), b);
    return d;
  }));
  comparer();
}
function comparer() {
  const attendu = $("hash-attendu").value.trim().toLowerCase(), v = $("hash-verdict");
  if (!attendu) { v.textContent = ""; return; }
  const nom = Object.keys(empreintes).find((n) => empreintes[n] === attendu);
  v.textContent = nom ? `Identique (${nom}) : rien n'a été modifié.` : "Différent : ce n'est pas le même contenu.";
  v.className = nom ? "bien" : "mal";
}
$("hash-texte").oninput = () => { $("hash-nom").textContent = ""; $("hash-fichier").value = ""; calculer(versOctets($("hash-texte").value)); };
$("hash-fichier").onchange = async () => {
  const f = $("hash-fichier").files[0];
  if (!f) return;
  $("hash-texte").value = "";
  if (f.size > 500e6) { $("hash-nom").textContent = "Trop gros (500 Mo maximum)."; return; }
  $("hash-nom").textContent = "Calcul en cours…";
  await calculer(new Uint8Array(await f.arrayBuffer()));
  $("hash-nom").textContent = f.name;
};
$("hash-attendu").oninput = comparer;

// ---------- Encoder ----------
function convertir(sens) {
  const [de, vers] = sens === "encoder" ? ["enc-clair", "enc-code"] : ["enc-code", "enc-clair"];
  $("enc-erreur").textContent = "";
  try { $(vers).value = ENCODAGES[$("enc-type").value][sens]($(de).value); }
  catch { $("enc-erreur").textContent = "Ce texte n'est pas dans le bon format."; }
}
$("enc-clair").oninput = $("enc-type").onchange = () => convertir("encoder");
$("enc-code").oninput = () => convertir("decoder");

// ---------- La ligne de commande ----------
const AIDE = `mdp <texte>       tester un mot de passe
generer           en créer un nouveau
lien <adresse>    analyser un lien
hash <texte>      calculer les empreintes
encoder <texte>   passer en Base64
decoder <texte>   revenir au texte
effacer           vider cette zone`;
const COMMANDES = {
  aide: () => AIDE,
  effacer: () => "",
  mdp: (t) => { ouvrir("mdp"); $("mdp-texte").value = t; testerMdp(); return ""; },
  generer: () => { ouvrir("generer"); generer(); return $("gen-sortie").textContent; },
  lien: (t) => { ouvrir("lien"); $("lien-texte").value = t; testerLien(); return ""; },
  hash: (t) => { ouvrir("hash"); $("hash-texte").value = t; calculer(versOctets(t)); return ""; },
  encoder: (t) => { ouvrir("base64"); $("enc-clair").value = t; convertir("encoder"); return $("enc-code").value; },
  decoder: (t) => { ouvrir("base64"); $("enc-code").value = t; convertir("decoder"); return $("enc-erreur").textContent || $("enc-clair").value; },
};
$("invite").onsubmit = (e) => {
  e.preventDefault();
  const [, nom, reste] = /^\s*(\S*)\s*(.*)$/.exec($("commande").value);
  if (!nom) return;
  const cle = nom.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const texte = Object.hasOwn(COMMANDES, cle) ? COMMANDES[cle](reste) : `« ${nom} » n'existe pas. Tape « aide ».`;
  $("sortie").textContent = texte;
  $("sortie").hidden = !texte;
  $("commande").value = "";
};

reglerGenre();
calculer(versOctets(""));
ouvrir(location.hash.slice(1));
