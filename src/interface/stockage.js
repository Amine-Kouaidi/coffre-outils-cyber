// Ce qui est gardé sur l'appareil : réglages et progression. Jamais ce que vous tapez dans un outil.
export const RANGEMENTS = {
  theme: "Thème choisi", animations: "Réglage des animations", porte: "Porte au démarrage", favoris: "Outils favoris", recents: "Derniers outils ouverts", progres: "Défis, points et badges",
};
const secours = new Map();
export function lire(nom, defaut) {
  try { const v = localStorage.getItem("coffre:" + nom); return v === null ? (secours.get(nom) ?? defaut) : JSON.parse(v); } catch { return secours.get(nom) ?? defaut; }
}
export function ecrire(nom, v) { secours.set(nom, v); try { localStorage.setItem("coffre:" + nom, JSON.stringify(v)); } catch { /* navigation privée : on garde en mémoire */ } }
export function oublier(nom) { secours.delete(nom); try { localStorage.removeItem("coffre:" + nom); } catch { /* rien */ } }
export const garde = (nom) => { try { return localStorage.getItem("coffre:" + nom) !== null; } catch { return secours.has(nom); } };
export const session = { lire: (n) => { try { return sessionStorage.getItem("coffre:" + n); } catch { return secours.get("s" + n) ?? null; } }, ecrire: (n, v) => { secours.set("s" + n, v); try { sessionStorage.setItem("coffre:" + n, v); } catch { /* rien */ } } };
const liste = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
export const favoris = () => liste(lire("favoris", []));
export function basculerFavori(id) { const f = favoris(); ecrire("favoris", f.includes(id) ? f.filter((x) => x !== id) : [...f, id]); return !f.includes(id); }
export const recents = () => liste(lire("recents", []));
export const ajouterRecent = (id) => ecrire("recents", [id, ...recents().filter((x) => x !== id)].slice(0, 6));
