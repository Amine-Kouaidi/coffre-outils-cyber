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

