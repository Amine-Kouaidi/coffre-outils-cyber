// Points, badges et succès. Tout est recalculé à partir des défis finis.
import { DEFIS, BADGES, SUCCES, niveauPour, xpGagne, defi } from "../coeur/defis.js";
import { lire, ecrire } from "./stockage.js";
import { annoncer } from "./dom.js";

const VIDE = () => ({ defis: {}, actions: {}, erreurs: 0 });
export function progres() {
  const p = lire("progres", null), objet = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
  return p && typeof p === "object" ? { defis: objet(p.defis), actions: objet(p.actions), erreurs: Number(p.erreurs) || 0 } : VIDE();
}
export const xpTotal = (p = progres()) => DEFIS.reduce((s, d) => s + (p.defis[d.id]?.fini ? xpGagne(d, p.defis[d.id].indices || 0) : 0), 0);
export const niveau = (p) => niveauPour(xpTotal(p));
const gagnes = (p) => new Set([...BADGES.filter((b) => b.ok(p)).map((b) => b.id), ...SUCCES.filter((s) => s.compte(p) >= s.but).map((s) => s.id)]);

function changer(modifier) {
  const p = progres(), avant = gagnes(p), nivAvant = niveau(p).numero;
  modifier(p); ecrire("progres", p);
  const apres = gagnes(p), n = niveau(p);
  for (const b of [...BADGES, ...SUCCES]) if (apres.has(b.id) && !avant.has(b.id)) annoncer(`${b.but ? "Succès" : "Badge"} : ${b.nom}`, b.comment, b.icone || "trophy");
  if (n.numero > nivAvant) annoncer(`Niveau ${n.numero} : ${n.nom}`, `${xpTotal(p)} XP`, "trophy");
  document.dispatchEvent(new Event("progres"));
}
// Un outil a vraiment servi (pas seulement été ouvert).
export const noterAction = (outil) => changer((p) => { p.actions[outil] = (p.actions[outil] || 0) + 1; });
export const noterErreur = () => changer((p) => { p.erreurs++; });
export const debloquerIndice = (id) => changer((p) => { const d = (p.defis[id] ||= {}); d.indices = Math.min(defi(id).indices.length, (d.indices || 0) + 1); });
export const finirDefi = (id) => changer((p) => { const d = (p.defis[id] ||= {}); if (!d.fini) d.fini = Date.now(); });
