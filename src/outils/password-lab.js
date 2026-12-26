import { h, vider, icone, bouton, boutonIcone, boutonCopier, panneau, champMotDePasse, onglets, mesure, alerte } from "../interface/dom.js";
import { charger } from "../interface/travail.js";
import { genererMotDePasse, genererPhrase, forceTirage } from "../coeur/generateur.js";

const COULEURS = ["fort", "fort", "moyen", "bon", "bon"];
const nb = (x) => x.toLocaleString("fr-FR");
const vitesse = (v) => (v >= 1e12 ? `${nb(v / 1e12)} mille milliards d'essais` : v >= 1e9 ? `${nb(v / 1e9)} milliard${v >= 2e9 ? "s" : ""} d'essais` : v >= 1e6 ? `${nb(v / 1e6)} millions d'essais` : `${nb(v)} essais`) + " par seconde";

export default function ({ entree, noter }) {
  // ---------- Analyse ----------
  let stockage = "md5", outil = null, note = false;
  const { el: champ, entree: saisie } = champMotDePasse("Mot de passe à tester", { surSaisie: () => analyser(), aide: "Il reste dans cette page. Il disparaît dès que vous la quittez." });
  const aiguille = h("i"), jauge = h("div.jauge-arc", {}, aiguille), verdict = h("strong.verdict"), sous = h("p.discret");
  const zone = h("div.colonne", { hidden: true }), vide = h("p.etat-vide", {}, "Tapez un mot de passe pour voir sa solidité, morceau par morceau.");
  const mesures = h("div.mesures"), classes = h("div.pastilles"), decoupe = h("div.decoupe"), faiblesses = h("div.pile"), conseils = h("ul.conseils"), duel = h("div.duel");
  zone.append(
    h("div.panneau.resultat-mdp", {}, h("div.jauge-bloc", {}, jauge, h("div", {}, verdict, sous)), mesures, classes),
    panneau("Pourquoi ?", h("p.discret", {}, "Le mot de passe est coupé en morceaux, comme le ferait un logiciel d'attaque."), decoupe, faiblesses, h("h3", {}, "Pour l'améliorer"), conseils),
    panneau("Votre mot de passe face à un pirate", duel));

  async function analyser() {
    outil ||= await charger("motdepasse");
    const mdp = saisie.value, r = outil.analyserMotDePasse(mdp);
    zone.hidden = !r; vide.hidden = Boolean(r);
    if (!r) return;
    if (!note && mdp.length > 3) { note = true; noter(); }
    const c = COULEURS[r.niveau];
    jauge.dataset.etat = c; jauge.style.setProperty("--part", Math.min(1, r.bits / 100));
    verdict.textContent = r.nom; verdict.dataset.etat = c;
    sous.textContent = `Environ ${Math.round(r.bits)} bits d'entropie réelle. On vise 80 ou plus.`;
    vider(mesures, mesure("Longueur", `${r.longueur} caractère${r.longueur > 1 ? "s" : ""}`), mesure("Entropie estimée", `${Math.round(r.bits)} bits`), mesure("S'il était tiré au hasard", `${Math.round(r.bitsTheoriques)} bits`));
    vider(classes, [["minuscules", "Minuscules"], ["majuscules", "Majuscules"], ["chiffres", "Chiffres"], ["symboles", "Caractères spéciaux"]].map(([k, t]) => h("span.pastille", { class: r.classes[k] ? "oui" : "non" }, icone(r.classes[k] ? "check" : "x"), t, h("span.hors-ecran", {}, r.classes[k] ? " : présents" : " : absents"))));
    vider(decoupe, r.morceaux.map((m) => h("div.morceau", { class: m.type, style: { "--poids": Math.max(1, m.bits).toFixed(1) } }, h("code", {}, m.texte), h("span", {}, { mot: "mot connu", motif: "motif connu", hasard: "imprévisible", separateur: "séparateur" }[m.type]), h("small", {}, `${m.bits < 10 ? m.bits.toFixed(1).replace(".", ",") : Math.round(m.bits)} bits`))));
    vider(faiblesses, r.faiblesses.length ? r.faiblesses.map((f) => alerte(r.niveau >= 3 ? "info" : "moyen", null, f)) : alerte("info", null, "Aucun mot, date ou suite reconnu. Sa force vient de sa longueur et du hasard."));
    vider(conseils, r.conseils.map((x) => h("li", {}, x)));
    dessinerDuel(r);
  }
  function dessinerDuel(r) {
    const { STOCKAGES, MATERIEL, temps, VITESSE_EN_LIGNE } = outil, s = STOCKAGES[stockage];
    const reperes = [[0, "1 s"], [3.56, "1 h"], [7.5, "1 an"], [10.5, "1 000 ans"], [17.64, "Univers"]];
    const place = (log) => `${Math.min(100, Math.max(2, ((log + 1) / 18.64) * 100))}%`;
    const piste = (nom, ic, texte, v) => {
      const sec = Math.log10(Math.max(1e-9, r.essais / 2 / v)), etat = sec < 7.5 ? "fort" : sec < 10.5 ? "moyen" : "bon";
      return h("div.piste", { "data-etat": etat }, h("div.piste-tete", {}, icone(ic), h("div", {}, h("h3", {}, nom), h("p.discret", {}, texte)), h("strong", {}, temps(r.essais, v))),
        h("div.piste-barre", {}, h("i", { style: { width: place(sec) } }), reperes.map(([l, t]) => h("span", { style: { left: place(l) } }, t))), h("p.aide", {}, `Hypothèse : ${vitesse(v)}`));
    };
    vider(duel,
      h("div.choix", { role: "group", "aria-label": "Comment le site protège les mots de passe" }, h("span", {}, "Le site volé utilisait :"), Object.entries(STOCKAGES).map(([k, x]) => h("button", { type: "button", "aria-pressed": String(k === stockage), onclick: () => { stockage = k; dessinerDuel(r); } }, x.nom))),
      h("p.discret", {}, s.note), piste("Un ordinateur classique", "terminal", MATERIEL.pc, s.pc), piste("Un attaquant équipé", "fingerprint", MATERIEL.pro, s.pro),
      h("p.aide", {}, `Ces durées supposent que la base du site a été volée et que chaque essai se fait hors ligne. En moyenne, on trouve à la moitié des essais. Directement sur un site qui limite à un essai toutes les 10 secondes, il faudrait : ${temps(r.essais, VITESSE_EN_LIGNE)}. Ce sont des ordres de grandeur, pas une garantie.`));
  }

  // ---------- Générateur ----------
  let genre = "hasard";
  const longueur = h("input", { type: "range", min: 8, max: 64, value: 20, id: "gen-longueur", oninput: () => generer() }), valeur = h("output", { for: "gen-longueur" });
  const nombre = h("input", { type: "number", min: 1, max: 20, value: 5, id: "gen-nombre", oninput: () => generer() });
  const cases = [["majuscules", "Majuscules (A-Z)"], ["minuscules", "Minuscules (a-z)"], ["chiffres", "Chiffres (0-9)"], ["symboles", "Symboles (!@#…)"], ["sansAmbigus", "Sans caractères ambigus (l, I, 1, O, 0)"]].map(([k, t]) => { const c = h("input", { type: "checkbox", checked: k !== "sansAmbigus", onchange: () => generer() }); return { k, c, el: h("label.case", {}, c, h("span", {}, t)) }; });
  const options = h("div.cases", {}, cases.map((c) => c.el)), sortie = h("ul.generes"), force = h("div"), etiquette = h("label", { for: "gen-longueur" });
  const genres = h("div.choix", { role: "group", "aria-label": "Type de mot de passe" }, [["hasard", "Caractères au hasard"], ["phrase", "Phrase de passe"]].map(([k, t]) => h("button", { type: "button", "data-k": k, onclick: () => { genre = k; Object.assign(longueur, k === "phrase" ? { min: 4, max: 12, value: 7 } : { min: 8, max: 64, value: 20 }); generer(); } }, t)));
  let liste = [];
  function generer() {
    for (const b of genres.children) b.ariaPressed = String(b.dataset.k === genre);
    options.hidden = genre === "phrase"; etiquette.textContent = genre === "phrase" ? "Nombre de mots" : "Longueur"; valeur.textContent = longueur.value;
    const n = Math.min(20, Math.max(1, Math.round(+nombre.value) || 1)), o = Object.fromEntries(cases.map((c) => [c.k, c.c.checked]));
    try { liste = Array.from({ length: n }, () => (genre === "phrase" ? genererPhrase(+longueur.value) : genererMotDePasse({ longueur: +longueur.value, ...o }))); }
    catch (e) { liste = []; vider(sortie); vider(force, alerte("moyen", null, e.message)); return; }
    const f = forceTirage(liste[0].bits);
    vider(force, h("div.force", { "data-etat": ["", "fort", "moyen", "bon", "bon"][f.niveau] }, h("div.force-barres", {}, [1, 2, 3, 4].map((i) => h("i", { class: i <= f.niveau ? "plein" : "" }))), h("span", {}, `${f.nom} : ${Math.floor(liste[0].bits)} bits de vrai hasard`)));
    vider(sortie, liste.map(({ texte }) => h("li", {}, h("code", {}, [...texte].map((c) => h("span", { class: /\d/.test(c) ? "ch" : /\p{L}/u.test(c) ? "" : "sy" }, c))), boutonCopier(() => texte))));
  }
  const generateur = h("div.panneau.grille-2", {},
    h("div.pile", {}, genres, h("div.champ", {}, h("div.ligne-champ", {}, etiquette, valeur), longueur), options, h("div.champ.court", {}, h("label", { for: "gen-nombre" }, "Combien en créer (1 à 20)"), nombre), h("div.actions", {}, bouton("En créer d'autres", () => { generer(); noter(); }, { icone: "refresh-cw", genre: "principal" }))),
    h("div.pile", {}, force, sortie, h("p.aide", {}, "Tirés au hasard par votre navigateur, à l'instant. Rien n'est gardé : copiez celui que vous choisissez.")));
  generer();

  const o = onglets([{ nom: "Tester", icone: "scan-search", contenu: h("div.colonne", {}, h("div.panneau", {}, champ), vide, zone) }, { nom: "Créer", icone: "refresh-cw", contenu: generateur }]);
  if (entree.texte) { saisie.value = entree.texte; analyser(); }
  if (entree.onglet) o.choisir(entree.onglet);
  else charger("motdepasse").catch(() => {}); // préparé d'avance : la première lettre répond tout de suite
  return o.el;
}
