import { h, vider, boutonCopier, champ, alerte } from "../interface/dom.js";
import { ENCODAGES } from "../coeur/encodage.js";

export default function ({ entree, noter }) {
  let type = "base64", note = false; const erreur = h("div", { "aria-live": "polite" });
  const clair = h("textarea", { rows: 9, spellcheck: false, oninput: () => passer("encoder") }), code = h("textarea.mono", { rows: 9, spellcheck: false, oninput: () => passer("decoder") });
  function passer(sens) {
    vider(erreur); const [de, vers] = sens === "encoder" ? [clair, code] : [code, clair];
    try { vers.value = ENCODAGES[type][sens](de.value); if (!note && de.value) { note = true; noter(); } } catch (e) { vers.value = ""; erreur.append(alerte("moyen", null, e.message)); }
  }
  const choix = h("div.choix", { role: "group", "aria-label": "Format" }, Object.entries(ENCODAGES).map(([k, e]) => h("button", { type: "button", "aria-pressed": String(k === type), onclick: (ev) => { type = k; for (const b of choix.children) b.ariaPressed = String(b === ev.currentTarget); passer("encoder"); } }, e.nom)));
  if (entree.texte) { if (entree.sens === "decoder") { code.value = entree.texte; passer("decoder"); } else { clair.value = entree.texte; passer("encoder"); } }
  return h("div.panneau.pile", {}, choix, erreur, h("div.grille-2", {}, h("div.pile", {}, champ("Texte normal", clair), h("div.actions", {}, boutonCopier(() => clair.value))), h("div.pile", {}, champ("Texte encodé", code), h("div.actions", {}, boutonCopier(() => code.value)))), alerte("info", null, "Encoder change l'écriture, pas le secret : n'importe qui peut décoder. Pour protéger, utilisez File Encryption."));
}
