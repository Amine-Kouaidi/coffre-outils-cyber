import { h, vider, ajouter, icone, bouton, boutonCopier, champMotDePasse, onglets, zoneFichier, progression, alerte, mesure, messageErreur, telecharger } from "../interface/dom.js";
import { charger, travailler } from "../interface/travail.js";
import { tailleLisible, ErreurOutil } from "../coeur/octets.js";

const MAX = 1e9, MIN = 8;
export default function ({ entree, noter, surSortie, aller }) {
  let tache = null; surSortie(() => tache?.annuler());

  function atelier(sens) {
    const chiffrer = sens === "chiffrer"; let fichier = null;
    const prog = progression(), resultat = h("div.pile", { "aria-live": "polite" }), force = h("div");
    const mdp = champMotDePasse(chiffrer ? "Mot de passe" : "Mot de passe du fichier", { auto: chiffrer ? "new-password" : "off", surSaisie: () => verifier(), aide: chiffrer ? `${MIN} caractères minimum. Notez-le : sans lui, le fichier est perdu.` : null });
    const confirme = chiffrer ? champMotDePasse("Confirmez le mot de passe", { auto: "new-password", surSaisie: () => verifier() }) : null;
    const go = bouton(chiffrer ? "Chiffrer le fichier" : "Déchiffrer le fichier", lancer, { icone: chiffrer ? "lock" : "lock-open", genre: "principal", disabled: true });
    const stop = bouton("Annuler", () => tache?.annuler(), { icone: "x" }); stop.hidden = true;
    const depot = zoneFichier({ texte: chiffrer ? "Fichier à protéger" : "Fichier .coffre à rouvrir", max: MAX + 1e6, surFichier: async (f) => {
      vider(resultat);
      const tete = new TextDecoder("latin1").decode(await f.slice(0, 8).arrayBuffer());
      if (!chiffrer && tete !== "COFFREv1") { fichier = null; depot.vide(); verifier(); throw new ErreurOutil("Ce fichier n'a pas été chiffré ici. Choisissez un fichier .coffre."); }
      if (chiffrer && tete === "COFFREv1") ajouter(resultat, alerte("moyen", "Ce fichier est déjà chiffré", "Vous pouvez le chiffrer une deuxième fois, mais il faudra alors l'ouvrir deux fois."));
      if (chiffrer && !f.size) ajouter(resultat, alerte("info", null, "Ce fichier est vide."));
      fichier = f; depot.montrer(f); verifier();
    } });
    let nv = 0;
    async function verifier() {
      const a = mdp.entree.value, b = confirme?.entree.value; const n = ++nv;
      go.disabled = !fichier || Boolean(tache) || (chiffrer ? a.length < MIN || a !== b : !a);
      if (!chiffrer) return;
      if (!a) return vider(force);
      const { analyserMotDePasse } = await charger("motdepasse"); if (n !== nv) return;
      const r = analyserMotDePasse(a), etat = ["fort", "fort", "moyen", "bon", "bon"][r.niveau];
      vider(force, h("div.force", { "data-etat": etat }, h("div.force-barres", {}, [0, 1, 2, 3].map((i) => h("i", { class: i < Math.max(1, r.niveau) ? "plein" : "" }))), h("span", {}, `${r.nom}${r.faiblesses.length && r.niveau < 3 ? ` : ${r.faiblesses[0]}` : ""}`)), a.length < MIN ? h("p.aide", {}, `Encore ${MIN - a.length} caractère${MIN - a.length > 1 ? "s" : ""}.`) : b && a !== b ? h("p.erreur", {}, "Les deux mots de passe sont différents.") : null);
    }
    async function lancer() {
      if (tache || go.disabled) return;
      const f = fichier, secret = mdp.entree.value; vider(resultat); stop.hidden = false; go.disabled = true;
      tache = travailler(sens, { blob: f, infos: { nom: f.name, type: f.type }, mdp: secret }, prog.montrer);
      try {
        const r = await tache;
        mdp.entree.value = ""; if (confirme) confirme.entree.value = ""; vider(force);
        if (chiffrer) {
          const nom = `${f.name}.coffre`; noter();
          ajouter(resultat, h("div.bandeau", { "data-etat": "bon" }, icone("lock"), h("div", {}, h("strong", {}, "Fichier chiffré"), h("p", {}, `${nom} · ${tailleLisible(r.blob.size)}`))),
            h("div.mesures", {}, mesure("Chiffrement", "AES-256-GCM"), mesure("Clé fabriquée par", r.methode), mesure("Taille", `${tailleLisible(f.size)} → ${tailleLisible(r.blob.size)}`)),
            r.methode !== "Argon2id" && alerte("info", null, "Argon2id n'est pas disponible dans ce navigateur : PBKDF2 a été utilisé avec 600 000 passages."),
            h("div.actions", {}, bouton("Télécharger le fichier chiffré", () => telecharger(r.blob, nom), { icone: "download", genre: "principal" }), bouton("Vérifier en le rouvrant", () => { o.choisir(1); ateliers[1].donner(new File([r.blob], nom)); }, { icone: "lock-open" })),
            alerte("moyen", "L'original est toujours là", "Il n'a pas été touché. Vérifiez que vous pouvez rouvrir le .coffre, puis supprimez vous-même l'original si vous voulez."));
        } else {
          noter();
          const type = /^image\/(png|jpeg|webp|gif)$/.test(r.type) ? r.type : "", b = new Blob([r.blob], { type: type || "application/octet-stream" });
          ajouter(resultat, h("div.bandeau", { "data-etat": "bon" }, icone("lock-open"), h("div", {}, h("strong", {}, "Fichier retrouvé, intact"), h("p", {}, `${r.nom} · ${tailleLisible(b.size)}`))), h("p.discret", {}, "Chaque bloc a passé le contrôle d'intégrité : pas un octet n'a changé depuis le chiffrement."),
            h("div.actions", {}, bouton("Télécharger", () => telecharger(b, r.nom), { icone: "download", genre: "principal" }), type && bouton("Ouvrir dans QR Inspector", () => aller("qr-inspector", { fichier: new File([b], r.nom, { type }) }), { icone: "qr-code" }), type === "image/png" && bouton("Chercher un message caché", () => aller("steganography-lab", { fichier: new File([b], r.nom, { type }), onglet: 1 }), { icone: "image" })));
          if (/\.txt$/i.test(r.nom) && b.size < 20000) { try { const t = new TextDecoder("utf-8", { fatal: true }).decode(await b.arrayBuffer()); ajouter(resultat, h("div.sortie", {}, h("pre", {}, t), boutonCopier(() => t))); } catch { /* pas du texte */ } }
        }
      } catch (e) { ajouter(resultat, alerte(e.code === "annule" ? "info" : "fort", e.code === "annule" ? null : chiffrer ? "Rien n'a été chiffré" : "Impossible de l'ouvrir", messageErreur(e))); }
      finally { tache = null; prog.cacher(); stop.hidden = true; verifier(); }
    }
    const form = h("form.pile", { onsubmit: (e) => { e.preventDefault(); lancer(); } }, mdp.el, confirme?.el, force, h("div.actions", {}, go, stop), prog.el);
    return { el: h("div.panneau.grille-2", {}, h("div.pile", {}, depot.el, form), h("div.pile", {}, resultat, h("div.schema", {}, (chiffrer ? [["key-round", "Mot de passe", "et sel au hasard"], ["fingerprint", "Argon2id", "64 Mo de mémoire"], ["lock", "AES-256-GCM", "bloc par bloc"], ["file-lock-2", "Fichier .coffre", "nom compris"]] : [["file-lock-2", "Fichier .coffre", "sel et nonce lus"], ["fingerprint", "Argon2id", "refait la clé"], ["shield-check", "Contrôle", "chaque bloc vérifié"], ["file", "Fichier d'origine", "identique"]]).map(([i, t, s]) => h("div", {}, icone(i), h("b", {}, t), h("span", {}, s)))))), donner: (f) => depot.donner([f]), mdp };
  }
  const ateliers = [atelier("chiffrer"), atelier("dechiffrer")];
  const o = onglets([{ nom: "Chiffrer", icone: "lock", contenu: ateliers[0].el }, { nom: "Déchiffrer", icone: "lock-open", contenu: ateliers[1].el }], () => tache?.annuler());
  if (entree.fichier) { const i = /\.coffre$/i.test(entree.fichier.name) ? 1 : 0; o.choisir(i); ateliers[i].donner(entree.fichier); }
  return o.el;
}
