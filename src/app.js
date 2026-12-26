// Point de départ : menu, navigation, porte. Chaque outil fabrique sa propre page dans src/outils/.
import { h, vider, icone, bouton, boutonIcone, alerte, messageErreur } from "./interface/dom.js";
import { THEMES, themeActuel, themeSuivant, reduit } from "./interface/theme.js";
import { lire, session, ajouterRecent, favoris, basculerFavori } from "./interface/stockage.js";
import { creerRecherche } from "./interface/recherche.js";
import { noterAction, niveau, xpTotal } from "./interface/progres.js";
import { charger } from "./interface/travail.js";
import { OUTILS, PAGES, CATEGORIES, page } from "./outils/liste.js";
import { defi } from "./coeur/defis.js";
import dashboard from "./outils/dashboard.js";
import passwordLab from "./outils/password-lab.js";
import urlAnalyzer from "./outils/url-analyzer.js";
import hashLab from "./outils/hash-lab.js";
import fileEncryption from "./outils/file-encryption.js";
import steganographyLab from "./outils/steganography-lab.js";
import privacyCleaner from "./outils/privacy-cleaner.js";
import qrInspector from "./outils/qr-inspector.js";
import classicalCryptoLab from "./outils/classical-crypto-lab.js";
import jwtInspector from "./outils/jwt-inspector.js";
import encoder from "./outils/encoder.js";
import cyberChallenges from "./outils/cyber-challenges.js";
import settings from "./outils/settings.js";

const VUES = { dashboard, "password-lab": passwordLab, "url-analyzer": urlAnalyzer, "hash-lab": hashLab, "file-encryption": fileEncryption, "steganography-lab": steganographyLab, "privacy-cleaner": privacyCleaner, "qr-inspector": qrInspector, "classical-crypto-lab": classicalCryptoLab, "jwt-inspector": jwtInspector, encoder, "cyber-challenges": cyberChallenges, settings };
let sorties = [], attente = null, defiEnCours = null, visites = 0;

// ---------- Menu et barre du haut ----------
const lienMenu = (p) => h("a.menu-lien", { href: `#/${p.id}`, "data-id": p.id, onclick: () => fermerMenu() }, icone(p.icone), h("span", {}, p.nom));
const menu = h("nav.menu", { id: "menu", "aria-label": "Navigation" },
  h("a.marque", { href: "#/dashboard", onclick: () => fermerMenu() }, h("span.marque-roue", { "aria-hidden": "true" }), h("span", {}, "Coffre", h("small", {}, "outils cyber"))),
  h("div.menu-corps", {}, lienMenu(page("dashboard")), Object.entries(CATEGORIES).map(([c, t]) => h("div.menu-groupe", {}, h("h2", {}, t), OUTILS.filter((o) => o.cat === c).map(lienMenu))), h("div.menu-groupe", {}, h("h2", {}, "Le coffre"), lienMenu(page("cyber-challenges")), lienMenu(page("settings")))),
  h("p.menu-pied", {}, icone("lock"), "Tout reste sur votre appareil"));
const burger = boutonIcone("Ouvrir le menu", "menu", () => { const o = document.body.classList.toggle("menu-ouvert"); burger.ariaExpanded = String(o); if (o) menu.querySelector("a").focus(); }, { class: "burger", "aria-controls": "menu", "aria-expanded": "false" });
const fermerMenu = () => { document.body.classList.remove("menu-ouvert"); burger.ariaExpanded = "false"; };
const retour = boutonIcone("Retour", "arrow-left", () => (visites > 1 ? history.back() : aller("dashboard"))), ariane = h("nav.ariane", { "aria-label": "Fil d'Ariane" });
const btnTheme = boutonIcone("Changer de thème", "moon", themeSuivant), puceNiveau = h("a.puce-niveau", { href: "#/cyber-challenges" });
const peindreTheme = () => { const t = THEMES.find((x) => x.id === themeActuel()); vider(btnTheme, icone(t.icone)); btnTheme.title = btnTheme.ariaLabel = `Thème ${t.nom}. Changer`; };
const peindreNiveau = () => { const n = niveau(); vider(puceNiveau, icone("trophy"), h("span", {}, `Niveau ${n.numero}`), h("small", {}, `${xpTotal()} XP`)); };
document.addEventListener("theme", peindreTheme); document.addEventListener("progres", peindreNiveau); peindreTheme(); peindreNiveau();
const contenu = h("main.contenu", { id: "contenu" });
const app = h("div.app", {}, h("a.evitement", { href: "#contenu", onclick: (e) => { e.preventDefault(); contenu.querySelector("h1")?.focus(); } }, "Aller au contenu"), menu, h("div.voile", { onclick: fermerMenu }), h("div.principal-zone", {}, h("header.haut", {}, burger, retour, ariane, h("button.btn-recherche", { type: "button", onclick: () => ouvrirRecherche(), "aria-label": "Chercher (Ctrl + K)" }, icone("search"), h("span", {}, "Chercher"), h("kbd", {}, "Ctrl K")), btnTheme, puceNiveau), contenu));
document.getElementById("app").replaceChildren(app);
const ouvrirRecherche = creerRecherche((id, e) => aller(id, e));

// ---------- Navigation ----------
export function aller(id, entree = {}) {
  attente = entree;
  const cible = `#/${id}${entree.sous ? `/${entree.sous}` : ""}`;
  if (location.hash === cible) afficher(); else location.hash = cible;
}
function afficher() {
  const [, id, sous] = location.hash.split("/"), p = page(id) || page("dashboard"), entree = { ...attente, sous }; attente = null; visites++;
  for (const f of sorties) try { f(); } catch { /* la page est déjà partie */ }
  sorties = [];
  // Le défi reste accroché en haut tant qu'on passe d'un outil à l'autre.
  if (entree.defi) defiEnCours = entree.defi; else if (["dashboard", "cyber-challenges", "settings"].includes(p.id)) defiEnCours = null;
  const ctx = { entree, aller: (i, e = {}) => aller(i, e), surSortie: (f) => sorties.push(f), noter: () => noterAction(p.id), reduit, ouvrirRecherche, rejouerPorte: () => ouvrirPorte(true) };
  let corps; try { corps = VUES[p.id](ctx); } catch (e) { corps = alerte("fort", "Cette page n'a pas pu s'ouvrir", messageErreur(e)); }
  const d = p.id === "cyber-challenges" && sous && defi(sous), titre = d ? d.titre : p.nom;
  document.title = p.id === "dashboard" ? "Coffre à outils cyber" : `${titre} · Coffre`;
  for (const a of menu.querySelectorAll(".menu-lien")) if (a.dataset.id === p.id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  retour.hidden = p.id === "dashboard";
  vider(ariane, p.id !== "dashboard" && h("ol", {}, h("li", {}, h("a", { href: "#/dashboard" }, "Dashboard")), CATEGORIES[p.cat] && h("li.moyen", {}, CATEGORIES[p.cat]), d ? [h("li", {}, h("a", { href: "#/cyber-challenges" }, p.nom)), h("li", { "aria-current": "page" }, d.titre)] : h("li", { "aria-current": "page" }, p.nom)));
  if (p.id !== "dashboard") ajouterRecent(p.id);
  const changer = () => { vider(contenu, h("div.page", { "data-page": p.id }, p.id !== "dashboard" && entete(p, d, titre), defiEnCours && OUTILS.includes(p) && bandeDefi(defiEnCours), corps)); scrollTo(0, 0); if (visites > 1) contenu.querySelector("h1")?.focus({ preventScroll: true }); };
  if (document.startViewTransition && !reduit() && visites > 1 && !document.hidden) document.startViewTransition(changer).finished.catch(() => {}); else changer();
}
function entete(p, d, titre) {
  const outil = OUTILS.includes(p), etoile = outil && h("button.etoile", { type: "button", onclick: () => { basculerFavori(p.id); dire(); } }, icone("star"));
  const dire = () => { const f = favoris().includes(p.id); etoile.ariaPressed = String(f); etoile.ariaLabel = etoile.title = f ? "Retirer des favoris" : "Mettre en favori"; };
  if (etoile) dire();
  return h("header.entete", {}, h("span.entete-icone", {}, icone(p.icone)), h("div", {}, h("h1", { tabIndex: -1 }, titre), !d && h("p", {}, p.bref)), etoile,
    outil && h("details.intro", {}, h("summary", {}, icone("circle-help"), "Comment ça marche ?"), h("ol", {}, p.intro.map((t) => h("li", {}, t))), h("p", {}, icone("triangle-alert"), p.limite)));
}
const bandeDefi = (id) => { const d = defi(id); return h("div.bande-retour", {}, icone("flag"), h("span", {}, "Défi en cours : ", h("strong", {}, d.titre)), bouton("Donner ma réponse", () => aller("cyber-challenges", { sous: id }), { genre: "petit principal", icone: "arrow-left" })); };
addEventListener("hashchange", afficher);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") fermerMenu(); });
// Un fichier lâché à côté d'une zone ne doit pas remplacer la page.
for (const t of ["dragover", "drop"]) addEventListener(t, (e) => e.preventDefault());

// ---------- La porte du coffre ----------
async function ouvrirPorte(forcer = false) {
  const zone = document.getElementById("porte"), corps = document.body;
  const finir = () => { corps.classList.remove("porte-fermee"); zone.classList.add("part"); app.inert = false; setTimeout(() => { porte?.arreter(); zone.hidden = true; zone.replaceChildren(); }, 700); };
  if (!forcer && (session.lire("porte") || lire("porte", true) === false || reduit())) { zone.hidden = true; corps.classList.remove("porte-fermee"); return; }
  session.ecrire("porte", "1");
  let porte, parti = false; const sortir = () => { if (parti) return; parti = true; removeEventListener("keydown", touche); finir(); }, touche = (e) => { if (e.key === "Escape" || e.key === "Enter") { e.preventDefault(); sortir(); } };
  zone.hidden = false; zone.classList.remove("part"); corps.classList.add("porte-fermee"); app.inert = true;
  const passer = bouton("Passer l'ouverture", sortir, { icone: "skip-forward", genre: "passer" }), scene = h("div.porte-scene", { "aria-hidden": "true" });
  zone.replaceChildren(scene, passer); passer.focus({ preventScroll: true }); addEventListener("keydown", touche);
  try {
    const m = await charger("porte"); if (parti) return;
    porte = m.creerPorte(scene, { simple: innerWidth < 700 || (navigator.hardwareConcurrency || 8) <= 2 });
    porte.lancer({ surTemps: (t) => { if (t > porte.DUREE - 0.55) sortir(); }, surFin: sortir });
  } catch (e) { console.info("Porte 3D indisponible, on entre directement.", e?.message); sortir(); }
}
afficher(); ouvrirPorte();
