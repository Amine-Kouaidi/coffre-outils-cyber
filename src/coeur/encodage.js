// Encoder n'est pas chiffrer : tout le monde peut revenir en arrière.
import { versOctets, versTexte, enHex, ErreurOutil } from "./octets.js";

export function base64VersOctets(texte) {
  const t = texte.replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (/[^A-Za-z0-9+/]/.test(t) || t.length % 4 === 1) throw new ErreurOutil("Ce texte n'est pas du Base64.");
  return Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
}
export const octetsVersBase64 = (o) => {
  let s = "";
  for (let i = 0; i < o.length; i += 8192) s += String.fromCharCode(...o.subarray(i, i + 8192));
  return btoa(s);
};
const lire = (octets) => {
  try { return versTexte(octets); } catch { throw new ErreurOutil("Le décodage marche, mais le résultat n'est pas du texte."); }
};

export const ENCODAGES = {
  base64: { nom: "Base64", encoder: (t) => octetsVersBase64(versOctets(t)), decoder: (t) => lire(base64VersOctets(t)) },
  hex: {
    nom: "Hexadécimal",
    encoder: (t) => enHex(versOctets(t)),
    decoder: (t) => {
      const p = t.replace(/0x|[\s:]/gi, "");
      if (p.length % 2 || /[^0-9a-f]/i.test(p)) throw new ErreurOutil("Il faut des paires de 0 à 9 et de A à F.");
      return lire(Uint8Array.from(p.match(/../g) || [], (x) => parseInt(x, 16)));
    },
  },
  binaire: {
    nom: "Binaire",
    encoder: (t) => Array.from(versOctets(t), (o) => o.toString(2).padStart(8, "0")).join(" "),
    decoder: (t) => {
      const p = t.replace(/\s/g, "");
      if (p.length % 8 || /[^01]/.test(p)) throw new ErreurOutil("Il faut des groupes de huit 0 et 1.");
      return lire(Uint8Array.from(p.match(/.{8}/g) || [], (x) => parseInt(x, 2)));
    },
  },
  url: {
    nom: "Adresse web (%20)",
    encoder: (t) => encodeURIComponent(t),
    decoder: (t) => { try { return decodeURIComponent(t); } catch { throw new ErreurOutil("Il y a un % mal écrit dans ce texte."); } },
  },
};
