// Dit ce que contient un QR code et ce qu'il ferait sur un téléphone.
const lireChamps = (t) => { const r = {}; for (const m of t.matchAll(/([A-Z]+):((?:\\.|[^;\\])*);?/g)) r[m[1]] = m[2].replace(/\\(.)/g, "$1"); return r; };
export function typeQr(texte) {
  const t = texte.trim();
  if (/^wifi:/i.test(t)) { const c = lireChamps(t.slice(5)); return { type: "wifi", nom: "Réseau Wi-Fi", champs: [["Réseau", c.S || ""], ["Sécurité", c.T || "aucune"], ["Mot de passe", c.P || "aucun"]], signals: [{ gravite: /^(nopass|)$/i.test(c.T || "") ? "moyen" : "info", titre: "Connexion à un réseau", detail: "Votre téléphone proposera de rejoindre ce Wi-Fi. Un réseau inconnu peut observer ce que vous faites." }] }; }
  if (/^otpauth:/i.test(t)) return { type: "secret", nom: "Clé de double authentification", champs: [], signals: [{ gravite: "fort", titre: "Ce QR code est un secret", detail: "Il permet de fabriquer vos codes de connexion. Ne le partagez jamais, même en capture d'écran." }] };
  if (/^(bitcoin|ethereum|litecoin|monero):/i.test(t)) return { type: "paiement", nom: "Paiement en cryptomonnaie", champs: [["Adresse", t.split(":")[1].split("?")[0]]], signals: [{ gravite: "moyen", titre: "Demande de paiement", detail: "Un envoi de cryptomonnaie ne s'annule pas. Vérifiez l'adresse par un autre moyen." }] };
  if (/^mailto:/i.test(t)) return { type: "mail", nom: "E-mail à envoyer", champs: [["Destinataire", decodeURIComponent(t.slice(7).split("?")[0])]], signals: [{ gravite: "info", titre: "Prépare un e-mail", detail: "Relisez le destinataire et le texte avant d'envoyer." }] };
  if (/^(tel|sms|smsto):/i.test(t)) return { type: "telephone", nom: /^tel/i.test(t) ? "Appel téléphonique" : "SMS à envoyer", champs: [["Numéro", t.split(/[:?]/)[1]]], signals: [{ gravite: /[:](\+33|0)?8[19]/.test(t) || /:3\d{3}$|:[3-8]\d{4}$/.test(t) ? "moyen" : "info", titre: "Appelle ou écrit à un numéro", detail: "Vérifiez que le numéro n'est pas surtaxé." }] };
  if (/^begin:vcard/i.test(t)) return { type: "contact", nom: "Fiche de contact", champs: [...t.matchAll(/^(FN|TEL|EMAIL|ORG|URL)[^:]*:(.+)$/gim)].slice(0, 8).map((m) => [{ FN: "Nom", TEL: "Téléphone", EMAIL: "E-mail", ORG: "Société", URL: "Site" }[m[1].toUpperCase()], m[2].trim()]), signals: [] };
  if (/^geo:/i.test(t)) return { type: "lieu", nom: "Position sur une carte", champs: [["Coordonnées", t.slice(4).split("?")[0]]], signals: [] };
  if (/^[a-z][a-z0-9+.-]*:\S+$/i.test(t) || /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}([/?#]\S*)?$/i.test(t)) return { type: "lien", nom: "Lien", champs: [], signals: [] };
  return { type: "texte", nom: "Texte", champs: [], signals: [] };
}
