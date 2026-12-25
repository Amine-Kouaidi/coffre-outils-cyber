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

