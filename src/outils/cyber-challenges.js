import { h, vider, icone, bouton, boutonCopier, alerte, telecharger, messageErreur } from "../interface/dom.js";
import { charger } from "../interface/travail.js";
import { DEFIS, BADGES, SUCCES, defi, bonneReponse, xpGagne } from "../coeur/defis.js";
import { progres, niveau, xpTotal, debloquerIndice, finirDefi, noterErreur } from "../interface/progres.js";
import { page } from "./liste.js";

const fichierDefi = async (nom) => { const { FICHIERS } = await charger("defis"), [type, b] = FICHIERS[nom]; return new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], nom, { type }); };
const oldate = (t) => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

export default function ({ entree, aller }) { return entree.sous && defi(entree.sous) ? vueDefi(defi(entree.sous), aller) : vueListe(aller); }

export function jaugeNiveau(p = progres()) {
  const n = niveau(p), xp = xpTotal(p);
  return h("div.niveau", {}, h("div.niveau-rond", { style: { "--part": n.part } }, h("b", {}, String(n.numero))), h("div", {}, h("strong", {}, n.nom), h("span", {}, n.fin ? `${xp} XP · encore ${n.fin - xp} pour le niveau ${n.numero + 1}` : `${xp} XP · niveau maximum`)));
}
function vueListe(aller) {
  const p = progres(), finis = DEFIS.filter((d) => p.defis[d.id]?.fini), suivant = DEFIS.find((d) => !p.defis[d.id]?.fini);
  return h("div.colonne", {},
    h("section.panneau.tete-defis", {}, jaugeNiveau(p), h("div.avancee", {}, h("div", {}, DEFIS.map((d) => h("i", { class: p.defis[d.id]?.fini ? "plein" : "", title: d.titre }))), h("span", {}, `${finis.length} défi${finis.length > 1 ? "s" : ""} sur 10`)), suivant && bouton(finis.length ? "Continuer" : "Commencer", () => aller("cyber-challenges", { sous: suivant.id }), { icone: "play", genre: "principal" })),
    h("ol.defis", {}, DEFIS.map((d, i) => { const e = p.defis[d.id] || {}; return h("li", {}, h("a.defi", { href: `#/cyber-challenges/${d.id}`, class: e.fini ? "fini" : "" }, h("span.defi-num", {}, e.fini ? icone("check") : String(i + 1)), h("span.defi-corps", {}, h("strong", {}, d.titre), h("span", {}, page(d.outil).nom)), h("span.etiquette", { class: { Facile: "bon", Moyen: "info", Difficile: "moyen", Expert: "fort" }[d.niveau] }, d.niveau), h("span.defi-xp", {}, `${e.fini ? xpGagne(d, e.indices || 0) : d.xp} XP`))); })),
    h("section.panneau", {}, h("h2", {}, "Badges"), h("ul.badges", {}, BADGES.map((b) => { const ok = b.ok(p); return h("li", { class: ok ? "ok" : "" }, h("span.badge-rond", {}, icone(ok ? b.icone : "lock")), h("strong", {}, b.nom), h("span", {}, b.comment), h("span.hors-ecran", {}, ok ? "Obtenu" : "Pas encore obtenu")); }))),
    h("section.panneau", {}, h("h2", {}, "Succès"), h("ul.succes", {}, SUCCES.map((s) => { const n = Math.min(s.but, s.compte(p)); return h("li", { class: n >= s.but ? "ok" : "" }, icone(n >= s.but ? "trophy" : "circle-dot"), h("div", {}, h("strong", {}, s.nom), h("span", {}, s.comment)), h("div.mini-barre", {}, h("i", { style: { width: `${(n / s.but) * 100}%` } })), h("b", {}, `${n}/${s.but}`)); }))),
    h("section.panneau", {}, h("h2", {}, "Historique"), finis.length ? h("ul.histoire", {}, [...finis].sort((a, b) => p.defis[b.id].fini - p.defis[a.id].fini).map((d) => h("li", {}, h("strong", {}, d.titre), h("span", {}, oldate(p.defis[d.id].fini)), h("span", {}, p.defis[d.id].indices ? `${p.defis[d.id].indices} indice${p.defis[d.id].indices > 1 ? "s" : ""}` : "sans indice"), h("b", {}, `+${xpGagne(d, p.defis[d.id].indices || 0)} XP`)))) : h("p.discret", {}, "Vos défis réussis apparaîtront ici.")));
}

function vueDefi(d, aller) {
  const rang = DEFIS.indexOf(d), outil = page(d.outil), suite = DEFIS[rang + 1], zoneIndices = h("div.pile"), zoneFin = h("div.pile", { "aria-live": "polite" }), form = h("form.pile"), gain = h("b");
  const etat = () => progres().defis[d.id] || {};
  const ouvrir = async (nom) => { try { const f = nom && (await fichierDefi(nom)); aller(d.outil, { defi: d.id, fichier: f || undefined, texte: d.donnee && d.id !== "fichier" && d.id !== "empreinte" ? d.donnee : undefined, attendu: d.id === "empreinte" ? d.donnee : undefined, onglet: d.id === "image" || d.id === "vigenere" ? 1 : undefined, ...(d.id === "empreinte" && { fichiers: await Promise.all(d.fichiers.map(fichierDefi)), fichier: undefined }) }); } catch (e) { zoneFin.append(alerte("fort", null, messageErreur(e))); } };
  function indices() {
    const n = etat().indices || 0, fini = etat().fini; gain.textContent = `${xpGagne(d, n)} XP`;
    vider(zoneIndices, d.indices.slice(0, fini ? d.indices.length : n).map((t, i) => h("div.indice", {}, h("b", {}, `Indice ${i + 1}`), h("p", {}, t))), !fini && n < d.indices.length && h("div.actions", {}, bouton(`Débloquer l'indice ${n + 1} sur ${d.indices.length}`, () => { debloquerIndice(d.id); indices(); }, { icone: "lightbulb" }), h("span.discret", {}, "Chaque indice enlève 20 % des points.")));
  }
  const champs = d.questions.map((q, i) => { const e = h("input", { type: "text", autocomplete: "off", spellcheck: false, id: `rep-${d.id}-${i}`, maxLength: 200, oninput: () => { e.removeAttribute("aria-invalid"); r.textContent = ""; } }), r = h("p.erreur", { role: "alert" }); return { e, r, el: h("div.champ", {}, h("label", { for: e.id }, q), e, r) }; });
  form.append(...champs.map((c) => c.el), h("div.actions", {}, h("button.btn.principal", { type: "submit" }, icone("check"), h("span", {}, "Valider"))));
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const ok = await Promise.all(champs.map((c, i) => bonneReponse(d.id, i, c.e.value)));
    champs.forEach((c, i) => { c.e.toggleAttribute("aria-invalid", !ok[i]); c.el.classList.toggle("juste", ok[i]); c.r.textContent = ok[i] ? "" : c.e.value.trim() ? "Ce n'est pas ça. Reprenez l'outil et regardez bien." : "Il manque une réponse."; });
    if (ok.every(Boolean)) { finirDefi(d.id); fin(); indices(); } else if (champs.some((c, i) => !ok[i] && c.e.value.trim())) noterErreur();
  };
  function fin() { form.hidden = true; vider(zoneFin, h("div.bandeau", { "data-etat": "bon" }, icone("trophy"), h("div", {}, h("strong", {}, `Défi réussi : +${xpGagne(d, etat().indices || 0)} XP`), h("p", {}, d.lecon))), h("div.actions", {}, suite ? bouton(`Défi suivant : ${suite.titre}`, () => aller("cyber-challenges", { sous: suite.id }), { icone: "arrow-right", genre: "principal" }) : bouton("Voir mes badges", () => aller("cyber-challenges"), { icone: "trophy", genre: "principal" }))); }
  indices(); if (etat().fini) fin();
  return h("div.colonne.etroit", {},
    h("section.panneau.pile", {}, h("div.defi-tete", {}, h("span.etiquette.info", {}, `Défi ${rang + 1} sur 10`), h("span.etiquette", {}, d.niveau), h("span", {}, "À gagner : ", gain)), h("p.histoire-texte", {}, d.histoire),
      d.donnee && h("div.champ", {}, h("span.titre-champ", {}, d.nature), h("div.sortie", {}, h("pre", {}, d.donnee), boutonCopier(() => d.donnee))),
      d.fichiers && h("ul.fichiers", {}, d.fichiers.map((n) => h("li", {}, icone("file"), h("code", {}, n), bouton("Télécharger", async () => { try { telecharger(await fichierDefi(n), n); } catch (e) { zoneFin.append(alerte("fort", null, messageErreur(e))); } }, { icone: "download", genre: "petit", "aria-label": `Télécharger ${n}` })))),
      h("div.actions", {}, bouton(`Ouvrir ${outil.nom}`, () => ouvrir(d.fichiers?.[0]), { icone: outil.icone, genre: "principal" }), d.id === "final" && h("span.discret", {}, "Téléchargez aussi scelle.coffre, il servira plus tard."))),
    h("section.panneau.pile", {}, h("h2", {}, "Votre réponse"), form, zoneFin), h("section.panneau.pile", {}, h("h2", {}, "Indices"), zoneIndices));
}
