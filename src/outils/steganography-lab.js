import { h, vider, ajouter, icone, bouton, boutonCopier, champ, champMotDePasse, onglets, zoneFichier, progression, alerte, mesure, messageErreur, telecharger } from "../interface/dom.js";
import { travailler, lirePixels, TAILLE_IMAGE } from "../interface/travail.js";
import { capacite } from "../coeur/capacite.js";
import { tailleLisible, versOctets } from "../coeur/octets.js";

export default function ({ entree, noter, surSortie }) {
  const adresses = [], url = (b) => { const u = URL.createObjectURL(b); adresses.push(u); return u; };
  surSortie(() => adresses.forEach((u) => URL.revokeObjectURL(u)));
  const apercu = (titre, blob, detail) => h("figure.apercu", {}, h("img", { src: url(blob), alt: titre }), h("figcaption", {}, h("b", {}, titre), h("span", {}, detail)));

  // ---------- Cacher ----------
  let image = null, original = null, occupe = false;
  const message = h("textarea", { rows: 5, maxLength: 2e6, placeholder: "Votre message secret…", oninput: () => jauger() });
  const mdp = champMotDePasse("Mot de passe (facultatif)", { auto: "new-password", surSaisie: () => jauger(), aide: "8 caractères minimum. Le message sera chiffré en AES-256-GCM avant d'être caché." });
  const place = h("div.capacite", { hidden: true }, h("div", {}, h("i")), h("span")), vues = h("div.apercus"), sortie = h("div.pile", { "aria-live": "polite" }), prog = progression();
  const go = bouton("Cacher le message", cacher, { icone: "eye-off", genre: "principal", disabled: true });
  const depot = zoneFichier({ texte: "Image de départ", aide: "PNG conseillé. JPEG et WebP acceptés, le résultat sera un PNG.", accepte: "image/*", max: TAILLE_IMAGE, surFichier: async (f) => {
    vider(sortie); vider(vues); image = null; jauger();
    image = await lirePixels(f); original = f; depot.montrer(f);
    vider(vues, apercu("Image originale", f, `${image.largeur} × ${image.hauteur} · ${tailleLisible(f.size)}`));
    if (!/png/.test(f.type)) ajouter(sortie, alerte("info", null, "Cette image n'est pas un PNG. Le résultat en sera un, souvent bien plus lourd : c'est normal, il ne perd aucun détail."));
    jauger();
  } });
  function jauger() {
    place.hidden = !image;
    if (!image) { go.disabled = true; return; }
    const max = capacite(image.pixels, Boolean(mdp.entree.value)), n = versOctets(message.value).length, trop = n > max, m = mdp.entree.value;
    place.dataset.etat = trop ? "fort" : n > max * 0.8 ? "moyen" : "bon";
    place.querySelector("i").style.width = `${Math.min(100, (n / Math.max(1, max)) * 100)}%`;
    place.querySelector("span").textContent = trop ? `Trop long de ${tailleLisible(n - max)}` : `${tailleLisible(n)} utilisés sur ${tailleLisible(max)} disponibles`;
    go.disabled = occupe || !n || trop || (m.length > 0 && m.length < 8);
  }
  async function cacher() {
    occupe = true; jauger(); vider(sortie); vues.querySelectorAll("figure:nth-child(n+2)").forEach((x) => x.remove());
    try {
      const secret = mdp.entree.value, r = await travailler("cacher", { image, message: message.value, mdp: secret }, prog.montrer), b = new Blob([r.png], { type: "image/png" });
      noter();
      vues.append(apercu("Image avec le message", b, `${image.largeur} × ${image.hauteur} · ${tailleLisible(b.size)}`));
      const nom = `${original.name.replace(/\.[^.]+$/, "")}-message.png`, voir = bouton("Voir les derniers bits", async () => {
        voir.disabled = true;
        const [a, c] = await Promise.all([travailler("bits", image), travailler("bits", await lirePixels(new File([b], nom, { type: "image/png" })))]);
        vues.append(apercu("Derniers bits, avant", new Blob([a], { type: "image/png" }), "Le bruit normal de l'image"), apercu("Derniers bits, après", new Blob([c], { type: "image/png" }), "Le message change le haut de l'image")); voir.remove();
      }, { icone: "eye" });
      ajouter(sortie, h("div.bandeau", { "data-etat": "bon" }, icone("check"), h("div", {}, h("strong", {}, "Message caché et relu avec succès"), h("p", {}, `${r.changes.toLocaleString("fr-FR")} valeurs de couleur modifiées, de 1 sur 255 à chaque fois.`))),
        h("div.mesures", {}, mesure("Avant", tailleLisible(original.size)), mesure("Après", tailleLisible(b.size)), mesure("Protection", secret ? "Chiffré, puis caché" : "Caché seulement")),
        h("div.actions", {}, bouton("Télécharger l'image", () => telecharger(b, nom), { icone: "download", genre: "principal" }), voir),
        alerte("moyen", "Envoyez-la comme fichier", "Une recompression JPEG, un redimensionnement ou un envoi par messagerie en mode photo détruit le message."));
      mdp.entree.value = "";
    } catch (e) { ajouter(sortie, alerte("fort", "Rien n'a été caché", messageErreur(e))); }
    finally { occupe = false; prog.cacher(); jauger(); }
  }

  // ---------- Retrouver ----------
  let image2 = null; const vue2 = h("div.apercus"), sortie2 = h("div.pile", { "aria-live": "polite" });
  const mdp2 = champMotDePasse("Mot de passe du message", {}), bloc2 = h("form.pile", { hidden: true, onsubmit: (e) => { e.preventDefault(); extraire(); } }, mdp2.el, h("div.actions", {}, h("button.btn.principal", { type: "submit" }, icone("lock-open"), h("span", {}, "Ouvrir le message"))));
  const depot2 = zoneFichier({ texte: "Image qui contient un message", aide: "PNG créé par cet outil", accepte: "image/*", max: TAILLE_IMAGE, surFichier: async (f) => { vider(sortie2); bloc2.hidden = true; mdp2.entree.value = ""; image2 = await lirePixels(f); depot2.montrer(f); vider(vue2, apercu("Image analysée", f, `${image2.largeur} × ${image2.hauteur} · ${tailleLisible(f.size)}`)); await extraire(); } });
  async function extraire() {
    vider(sortie2);
    try {
      const r = await travailler("extraire", { image: image2, mdp: mdp2.entree.value }); bloc2.hidden = true; mdp2.entree.value = ""; noter();
      ajouter(sortie2, h("div.bandeau", { "data-etat": "bon" }, icone("eye"), h("div", {}, h("strong", {}, "Message retrouvé"), h("p", {}, r.chiffre ? "Il était chiffré. Le mot de passe est le bon." : "Il n'était pas protégé par un mot de passe."))), h("div.sortie", {}, h("pre", {}, r.message), boutonCopier(() => r.message)));
    } catch (e) {
      if (e.code === "mdp") { const essai = Boolean(mdp2.entree.value); bloc2.hidden = false; ajouter(sortie2, alerte(essai ? "fort" : "info", essai ? null : "Message protégé", messageErreur(e))); mdp2.entree.focus(); }
      else ajouter(sortie2, alerte(e.code === "abime" ? "moyen" : "info", null, messageErreur(e)));
    }
  }
  const o = onglets([
    { nom: "Cacher un message", icone: "eye-off", contenu: h("div.colonne", {}, h("div.panneau.grille-2", {}, h("div.pile", {}, depot.el, vues), h("div.pile", {}, champ("Message", message), place, mdp.el, h("div.actions", {}, go), prog.el, sortie))) },
    { nom: "Retrouver un message", icone: "eye", contenu: h("div.panneau.grille-2", {}, h("div.pile", {}, depot2.el, vue2), h("div.pile", {}, sortie2, bloc2, h("p.aide", {}, "Seuls les messages cachés avec ce coffre peuvent être relus : chaque logiciel range les bits à sa façon."))) }]);
  if (entree.fichier) { const i = entree.onglet ?? 0; o.choisir(i); (i ? depot2 : depot).donner([entree.fichier]); }
  return o.el;
}
