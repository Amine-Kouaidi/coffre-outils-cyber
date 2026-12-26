import { lire, ecrire } from "./stockage.js";
export const THEMES = [
  { id: "dark", nom: "Dark", icone: "moon", texte: "Acier sombre et lumière cyan" },
  { id: "light", nom: "Light", icone: "sun", texte: "Clair, sobre, facile à lire" },
  { id: "matrix", nom: "Matrix", icone: "terminal", texte: "Terminal noir et vert" },
];
const racine = document.documentElement, systeme = matchMedia("(prefers-reduced-motion: reduce)");
export const themeActuel = () => racine.dataset.theme || "dark";
export function changerTheme(id, garder = true) {
  const t = THEMES.find((x) => x.id === id) || THEMES[0];
  racine.dataset.theme = t.id; if (garder) ecrire("theme", t.id);
  document.querySelector('meta[name="theme-color"]').content = { dark: "#080B12", light: "#EEF2F7", matrix: "#020503" }[t.id];
  document.dispatchEvent(new Event("theme"));
}
export const themeSuivant = () => changerTheme(THEMES[(THEMES.findIndex((t) => t.id === themeActuel()) + 1) % THEMES.length].id);
export const reduit = () => { const v = lire("animations", "auto"); return v === "non" || (v !== "oui" && systeme.matches); };
const appliquer = () => racine.classList.toggle("reduit", reduit());
export function reglerAnimations(v, garder = true) { if (garder) ecrire("animations", v); appliquer(); }
systeme.addEventListener("change", appliquer);
changerTheme(lire("theme", "dark"), false); appliquer();
