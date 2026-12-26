import { h, vider, icone, bouton, boutonCopier, panneau, champ, onglets, zoneFichier, progression, alerte, mesure, messageErreur } from "../interface/dom.js";
import { travailler } from "../interface/travail.js";
import { ALGOS, TAILLE_MAX, comparerBits, reconnaitre } from "../coeur/algos.js";
import { tailleLisible } from "../coeur/octets.js";

const format = (f) => { const e = f.name.includes(".") ? f.name.split(".").pop().toUpperCase().slice(0, 12) : ""; return [e || "Sans extension", f.type].filter(Boolean).join(" · "); };
const etiquetteAlgo = (n) => (ALGOS[n].etat === "obsolete" ? h("span.etiquette.moyen", { title: ALGOS[n].note }, "Obsolète") : h("span.etiquette.bon", {}, "Recommandé"));

export default function ({ entree, noter, surSortie }) {
  const taches = new Set();
  const lancer = (blob, noms, surProgres) => { const t = travailler("empreintes", { blob, noms }, surProgres); taches.add(t); t.catch(() => {}).finally(() => taches.delete(t)); return t; };
  surSortie(() => taches.forEach((t) => t.annuler()));

  // ---------- Calculer ----------
  let resultats = null, numero = 0, minuteur, note = false;
  const liste = h("div.empreintes"), prog = progression(), infos = h("p.discret"), verdict = h("div"), annuler = bouton("Annuler", () => taches.forEach((t) => t.annuler()), { genre: "petit", icone: "x" });
  annuler.hidden = true;
  const texte = h("textarea", { rows: 3, placeholder: "Ou écrivez un texte…", spellcheck: false, oninput: () => { clearTimeout(minuteur); minuteur = setTimeout(() => { depot.vide(); calculer(new Blob([texte.value]), `Texte de ${tailleLisible(new Blob([texte.value]).size)}`); }, 120); } });
  const attendu = h("input", { type: "text", spellcheck: false, autocapitalize: "off", placeholder: "Collez l'empreinte donnée par le site officiel", oninput: () => comparerAttendu() });
  const depot = zoneFichier({ max: TAILLE_MAX, surFichier: async (f) => { depot.montrer(f); texte.value = ""; await calculer(f, `${f.name} · ${tailleLisible(f.size)} · ${format(f)}`, true); } });
  async function calculer(blob, nom, fichier) {
    const n = ++numero; taches.forEach((t) => t.annuler());
    if (fichier) { resultats = null; vider(liste); vider(verdict); annuler.hidden = false; }
    infos.textContent = nom;
    try {
      const r = await lancer(blob, undefined, (p, t) => n === numero && fichier && prog.montrer(p, t));
      if (n !== numero) return;
      resultats = r;
      vider(liste, Object.entries(r).map(([a, v]) => h("div.empreinte", {}, h("div", {}, h("b", {}, a), etiquetteAlgo(a), h("small", {}, `${ALGOS[a].bits} bits`)), h("code", {}, v), boutonCopier(() => v), ALGOS[a].etat === "obsolete" && h("p.aide", {}, ALGOS[a].note))));
      comparerAttendu(); if (!note && blob.size) { note = true; noter(); }
    } catch (e) { if (n === numero) { infos.textContent = ""; vider(liste, alerte(e.code === "annule" ? "info" : "fort", null, messageErreur(e))); } }
    finally { if (n === numero) { prog.cacher(); annuler.hidden = true; } }
  }
  function comparerAttendu() {
    const t = attendu.value.trim(); vider(verdict);
    if (!t || !resultats) return;
    const r = reconnaitre(t);
    if (!r) return verdict.append(alerte("moyen", "Empreinte non reconnue", "Elle doit contenir 32, 40, 64 ou 128 caractères, de 0 à 9 et de a à f."));
    const pareil = resultats[r.nom] === r.valeur, vieux = ALGOS[r.nom].etat === "obsolete";
    verdict.append(pareil ? alerte(vieux ? "moyen" : "bon", `Identique en ${r.nom}`, vieux ? "Le contenu correspond, mais cet algorithme est obsolète : un attaquant pourrait fabriquer un faux avec la même empreinte. Cherchez un SHA-256." : "Le contenu est exactement celui annoncé.") : alerte("fort", `Différent en ${r.nom}`, "Ce n'est pas le même contenu. Ne lancez pas ce fichier s'il vient d'un téléchargement."));
  }
  const vueCalcul = h("div.colonne", {}, h("div.panneau.grille-2", {}, h("div.pile", {}, depot.el, texte), h("div.pile", {}, champ("Empreinte attendue (facultatif)", attendu, "Le type est reconnu tout seul à la longueur."), verdict)), panneau("Empreintes", infos, prog.el, annuler, liste));

  // ---------- Comparer deux fichiers ----------
  const fichiers = [null, null], donnees = [null, null], fiches = [h("div"), h("div")], bilan = h("div"); let algo = "SHA-256";
  const progs = [progression(), progression()];
  const depots = [0, 1].map((i) => zoneFichier({ texte: i ? "Deuxième fichier" : "Premier fichier", aide: "Vous pouvez en déposer deux d'un coup", max: TAILLE_MAX, plusieurs: true, surFichier: (l) => { const c = l.length > 1 ? [0, 1] : [i]; c.forEach((k, j) => { fichiers[k] = l[j]; donnees[k] = null; depots[k].montrer(l[j]); }); return Promise.all(c.map(traiter)); } }));
  async function traiter(i) {
    const f = fichiers[i], a = algo, valeur = h("dd", {}, "…"); vider(bilan);
    if (!f) return;
    vider(fiches[i], h("dl.fiche", {}, [["Nom", f.name], ["Taille", `${tailleLisible(f.size)} (${f.size.toLocaleString("fr-FR")} octets)`], ["Format", format(f)]].map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v))), h("div", {}, h("dt", {}, a), valeur)));
    try {
      const r = await lancer(f, [a], progs[i].montrer);
      if (fichiers[i] !== f || algo !== a) return;
      donnees[i] = r[a]; vider(valeur, h("code", {}, r[a])); conclure();
    } catch (e) { if (e.code !== "annule") vider(fiches[i], alerte("fort", null, messageErreur(e))); }
    finally { progs[i].cacher(); }
  }
  function conclure() {
    if (!donnees[0] || !donnees[1]) return;
    const pareil = donnees[0] === donnees[1], c = comparerBits(...donnees);
    noter();
    vider(bilan, h("section.panneau", {}, h("div.bandeau", { "data-etat": pareil ? "bon" : "fort" }, icone(pareil ? "check" : "x"), h("div", {}, h("strong", {}, pareil ? "Même contenu" : "Contenus différents"), h("p", {}, pareil ? `Les deux fichiers ont la même empreinte ${algo}. Leur nom peut être différent, pas leur contenu.` : `${c.differents} bits sur ${c.total} changent dans l'empreinte ${algo}.`))), ALGOS[algo].etat === "obsolete" && alerte("moyen", null, ALGOS[algo].note), !pareil && h("div.comparaison-hex", {}, donnees.map((d, i) => h("code", {}, [...d].map((x, j) => h("span", { class: x === donnees[1 - i][j] ? "" : "diff" }, x)))))));
  }
  const choixAlgo = h("div.choix", { role: "group", "aria-label": "Algorithme" }, h("span", {}, "Algorithme :"), Object.keys(ALGOS).map((a) => h("button", { type: "button", "aria-pressed": String(a === algo), onclick: (e) => { algo = a; for (const b of choixAlgo.querySelectorAll("button")) b.ariaPressed = String(b === e.currentTarget); taches.forEach((t) => t.annuler()); donnees.fill(null); [0, 1].forEach(traiter); } }, a)));
  const vueComparer = h("div.colonne", {}, h("div.panneau.pile", {}, choixAlgo, h("div.grille-2", {}, [0, 1].map((i) => h("div.pile", {}, depots[i].el, progs[i].el, fiches[i])))), bilan);

  // ---------- Effet avalanche ----------
  const zones = ["Bonjour, je paie 100 euros.", "Bonjour, je paie 900 euros."].map((v) => h("input", { type: "text", value: v, maxLength: 500, oninput: () => avalanche() }));
  const grille = h("div.avalanche", { role: "img" }, Array.from({ length: 256 }, () => h("i"))), chiffres = h("div.mesures"), hexs = h("div.comparaison-hex"); let na = 0;
  async function avalanche() {
    const n = ++na, e = await Promise.all(zones.map(async (z) => { const o = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(z.value)); return Array.from(new Uint8Array(o), (x) => x.toString(16).padStart(2, "0")).join(""); }));
    if (n !== na) return;
    const c = comparerBits(...e);
    [...grille.children].forEach((x, i) => { x.style.transitionDelay = `${((i % 32) + Math.floor(i / 32) * 2) * 9}ms`; x.classList.toggle("diff", c.carte[i]); });
    grille.ariaLabel = `${c.differents} bits différents sur 256`;
    vider(chiffres, mesure("Bits qui changent", `${c.differents} sur 256`), mesure("Part", `${Math.round((c.differents / 256) * 100)} %`), mesure("Attendu en moyenne", "50 %"));
    vider(hexs, e.map((d, i) => h("code", {}, [...d].map((x, j) => h("span", { class: x === e[1 - i][j] ? "" : "diff" }, x)))));
  }
  const vueAvalanche = h("div.panneau.pile", {}, h("p", {}, "Modifiez une seule lettre dans l'un des deux textes. Chaque case est un bit de l'empreinte SHA-256 : elle s'allume quand il change."), h("div.grille-2", {}, champ("Texte 1", zones[0]), champ("Texte 2", zones[1])), grille, chiffres, hexs);
  avalanche();

  const o = onglets([{ nom: "Calculer", icone: "fingerprint", contenu: vueCalcul }, { nom: "Comparer deux fichiers", icone: "file", contenu: vueComparer }, { nom: "Effet avalanche", icone: "circle-dot", contenu: vueAvalanche }]);
  if (entree.fichiers?.length > 1) { o.choisir(1); depots[0].donner(entree.fichiers); } else if (entree.fichier) depot.donner([entree.fichier]);
  else { texte.value = entree.texte || ""; calculer(new Blob([texte.value]), entree.texte ? "Texte" : "Texte vide : même « rien » a une empreinte."); }
  if (entree.attendu) attendu.value = entree.attendu;
  return o.el;
}
