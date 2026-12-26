// Lit les métadonnées d'une photo et les retire SANS retoucher les pixels (aucune perte de qualité).
import exifr from "exifr/dist/full.esm.mjs";
import { morceauxPng, estPng } from "./png.js";
import { coller, ErreurOutil } from "./octets.js";

export const TAILLE_MAX = 80e6;
const texte = (o, a, n) => String.fromCharCode(...o.subarray(a, a + n));
export function formatImage(o) {
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) return { nom: "JPEG", ext: "jpg", mime: "image/jpeg", nettoyable: true };
  if (estPng(o)) return { nom: "PNG", ext: "png", mime: "image/png", nettoyable: true };
  if (texte(o, 0, 4) === "RIFF" && texte(o, 8, 4) === "WEBP") return { nom: "WebP", ext: "webp", mime: "image/webp", nettoyable: true };
  if (texte(o, 4, 4) === "ftyp" && /^(heic|heix|hevc|mif1|msf1)/.test(texte(o, 8, 4))) return { nom: "HEIC (iPhone)", nettoyable: false };
  if (texte(o, 4, 4) === "ftyp" && /^avi[fs]/.test(texte(o, 8, 4))) return { nom: "AVIF", nettoyable: false };
  if (/^(II\*\0|MM\0\*)/.test(texte(o, 0, 4))) return { nom: "TIFF", nettoyable: false };
  if (/^GIF8/.test(texte(o, 0, 4))) return { nom: "GIF", nettoyable: false };
  return null;
}

const GROUPES = {
  gps: ["Localisation", "fort"], personne: ["Personne", "fort"], date: ["Date et heure", "moyen"], appareil: ["Appareil", "moyen"], logiciel: ["Logiciel", "moyen"], reglage: ["Réglages de la photo", "info"], autre: ["Autres", "info"],
};
const NOMS = {
  latitude: "Latitude", longitude: "Longitude", GPSAltitude: "Altitude", GPSImgDirection: "Direction de l'objectif", GPSSpeed: "Vitesse", GPSDateStamp: "Date GPS", GPSTimeStamp: "Heure GPS",
  Make: "Marque", Model: "Modèle", LensModel: "Objectif", LensMake: "Marque de l'objectif", BodySerialNumber: "Numéro de série", SerialNumber: "Numéro de série", LensSerialNumber: "Numéro de série de l'objectif", HostComputer: "Appareil utilisé",
  DateTimeOriginal: "Prise de vue", CreateDate: "Création", ModifyDate: "Modification", OffsetTime: "Fuseau horaire", OffsetTimeOriginal: "Fuseau horaire (prise de vue)",
  Artist: "Auteur", Copyright: "Droits", OwnerName: "Propriétaire", CameraOwnerName: "Propriétaire", creator: "Auteur", Creator: "Auteur", XPAuthor: "Auteur", ImageDescription: "Description", UserComment: "Commentaire", XPComment: "Commentaire", Comment: "Commentaire", Author: "Auteur", Title: "Titre", Description: "Description",
  Software: "Logiciel", CreatorTool: "Logiciel", ProcessingSoftware: "Logiciel", ISO: "Sensibilité ISO", FNumber: "Ouverture", ExposureTime: "Temps de pose", FocalLength: "Focale", FocalLengthIn35mmFormat: "Focale (équivalent 35 mm)", Flash: "Flash", Orientation: "Orientation", WhiteBalance: "Balance des blancs",
};
const OCULTES = /^(ExifImage|ImageWidth|ImageHeight|ColorSpace|YCbCr|ResolutionUnit|XResolution|YResolution|ExifVersion|FlashpixVersion|ComponentsConfiguration|Thumbnail|JFIF|Compression|GPSVersionID|GPSLatitude|GPSLongitude|InteropIndex|MakerNote|PrintImage)/;
function classer(cle) {
  if (/^(latitude|longitude|GPS|City|Country|State|Location|Sub-?location|Province)/i.test(cle)) return "gps";
  if (/(Artist|Copyright|Owner|Creator$|Author|Byline|By-line|Person|Comment|Description|Caption|Title|Rights|Subject|Keywords)/i.test(cle)) return "personne";
  if (/(Date|Time(?!r)|Offset|When)/i.test(cle) && !/ExposureTime/i.test(cle)) return "date";
  if (/(Make|Model|Serial|Lens|HostComputer|UniqueID)/i.test(cle)) return "appareil";
  if (/(Software|Tool|History|DocumentID|InstanceID|Toolkit)/i.test(cle)) return "logiciel";
  if (/(ISO|FNumber|Exposure|Focal|Flash|Orientation|White|Metering|Aperture|Shutter|Bright|Contrast|Satur|Sharp|Scene|Zoom|Gain|Sensing)/i.test(cle)) return "reglage";
  return "autre";
}
function ecrire(cle, v) {
  if (v instanceof Date) return isNaN(v) ? "" : v.toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "medium" });
  if (cle === "ExposureTime" && v > 0 && v < 1) return `1/${Math.round(1 / v)} s`;
  if (cle === "ExposureTime") return `${v} s`;
  if (cle === "FNumber") return `f/${v}`;
  if (/^FocalLength/.test(cle)) return `${v} mm`;
  if (cle === "GPSAltitude") return `${Math.round(v)} m`;
  if (typeof v === "number") return String(Math.round(v * 1e6) / 1e6);
  if (v instanceof Uint8Array || ArrayBuffer.isView(v)) {
    const t = Array.from(v).every((c) => c === 0 || (c >= 32 && c < 127)) ? String.fromCharCode(...v).replace(/\0/g, "").replace(/^(ASCII|UNICODE)/, "").trim() : "";
    return t || `${v.length} octets`;
  }
  if (Array.isArray(v)) return v.map((x) => ecrire("", x)).join(", ");
  if (typeof v === "object" && v) return v.value !== undefined ? ecrire(cle, v.value) : JSON.stringify(v).slice(0, 200);
  return String(v).replace(/\0/g, "").trim();
}

export async function lireMetadonnees(octets) {
  const format = formatImage(octets);
  if (!format) throw new ErreurOutil("Ce fichier n'est pas une image reconnue (JPEG, PNG, WebP, HEIC, AVIF, TIFF ou GIF).");
  const infos = [];
  const ajouter = (cle, valeur, source) => {
    if (OCULTES.test(cle) || valeur === undefined || valeur === null) return;
    const v = ecrire(cle, valeur).slice(0, 500);
    if (!v || infos.some((x) => x.nom === (NOMS[cle] || cle) && x.valeur === v)) return;
    const g = classer(cle);
    infos.push({ cle, nom: NOMS[cle] || cle, valeur: v, source, groupe: g, titre: GROUPES[g][0], gravite: GROUPES[g][1] });
  };
  let gps = null, miniature = null;
  if (["JPEG", "PNG", "TIFF"].includes(format.nom) || /HEIC|AVIF/.test(format.nom)) {
    const lire = (o) => exifr.parse(octets, o).catch(() => null);
    const r = await lire({ tiff: true, ifd0: {}, exif: true, gps: true, interop: false, xmp: true, iptc: true, icc: false, jfif: false, ihdr: false, mergeOutput: false, translateValues: true, reviveValues: true, sanitize: true });
    for (const [source, bloc] of Object.entries(r || {})) if (bloc && typeof bloc === "object") for (const [c, v] of Object.entries(bloc)) ajouter(c, v, source.toUpperCase());
    gps = await exifr.gps(octets).catch(() => null);
    miniature = format.nom === "JPEG" ? await exifr.thumbnail(octets).catch(() => null) : null;
  }
  const blocs = format.nettoyable ? analyserBlocs(octets, format).filter((b) => b.retirer) : [];
  for (const b of blocs) if (b.texte) ajouter(b.texte[0], b.texte[1], b.nom);
  if (format.nom === "WebP") {
    const b = blocs.find((x) => x.nom === "EXIF");
    if (b) { const brut = octets.subarray(b.debut + 8, b.fin), d = texte(brut, 0, 4) === "Exif" ? 6 : 0; const r = await exifr.parse(brut.slice(d), { gps: true, mergeOutput: false }).catch(() => null); for (const [s, x] of Object.entries(r || {})) if (x && typeof x === "object") for (const [c, v] of Object.entries(x)) ajouter(c, v, s.toUpperCase()); gps = await exifr.gps(brut.slice(d)).catch(() => null); }
  }
  if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) { ajouter("latitude", gps.latitude, "GPS"); ajouter("longitude", gps.longitude, "GPS"); } else gps = null;
  const ordre = Object.keys(GROUPES);
  infos.sort((a, b) => ordre.indexOf(a.groupe) - ordre.indexOf(b.groupe));
  return { format, infos, gps, miniature: miniature ? new Uint8Array(miniature) : null, blocs: blocs.map((b) => ({ nom: b.nom, taille: b.fin - b.debut })) };
}

// ---------- Découpage du fichier en blocs ----------
function blocsJpeg(o) {
  const blocs = [];
  let p = 2;
  while (p < o.length - 3) {
    if (o[p] !== 0xff) throw new ErreurOutil("Ce JPEG est abîmé.");
    const type = o[p + 1];
    if (type === 0xff) { p++; continue; }
    const fin = p + 2 + ((o[p + 2] << 8) | o[p + 3]);
    if (fin > o.length) throw new ErreurOutil("Ce JPEG est incomplet.");
    if (type === 0xda) { // début des pixels : on va jusqu'au marqueur de fin
      let q = fin;
      while (q < o.length - 1 && !(o[q] === 0xff && o[q + 1] !== 0 && !(o[q + 1] >= 0xd0 && o[q + 1] <= 0xd7) && o[q + 1] !== 0xff)) q++;
      blocs.push({ nom: "pixels", debut: p, fin: q, retirer: false });
      if (o[q + 1] === 0xd9 || q >= o.length - 1) {
        blocs.push({ nom: "fin", debut: q, fin: Math.min(q + 2, o.length), retirer: false });
        if (q + 2 < o.length) blocs.push({ nom: "Données après l'image", debut: q + 2, fin: o.length, retirer: true });
        return blocs;
      }
      p = q; continue;
    }
    const tete = texte(o, p + 4, Math.min(30, fin - p - 4));
    let nom = `Marqueur ${type.toString(16)}`, retirer = false, t = null;
    if (type === 0xe1) { nom = tete.startsWith("Exif") ? "EXIF" : tete.startsWith("http") ? "XMP" : "APP1"; retirer = true; }
    else if (type === 0xed) { nom = "IPTC / Photoshop"; retirer = true; }
    else if (type === 0xfe) { nom = "Commentaire"; retirer = true; t = ["Comment", new TextDecoder().decode(o.subarray(p + 4, fin))]; }
    else if (type === 0xe2 && !tete.startsWith("ICC_PROFILE")) { nom = "MPF"; retirer = true; }
    else if (type >= 0xe3 && type <= 0xef && type !== 0xee) { nom = `APP${type - 0xe0}`; retirer = true; }
    blocs.push({ nom, debut: p, fin, retirer, texte: t });
    p = fin;
  }
  throw new ErreurOutil("Ce JPEG est incomplet.");
}
const PNG_GARDER = new Set("IHDR PLTE IDAT IEND tRNS gAMA cHRM sRGB iCCP cICP sBIT bKGD hIST pHYs sPLT acTL fcTL fdAT".split(" "));
function blocsPng(o) {
  const blocs = [];
  let fin = 8;
  for (const m of morceauxPng(o)) {
    let t = null;
    if (m.type === "tEXt" || m.type === "iTXt") { const z = m.donnees.indexOf(0), cle = texte(m.donnees, 0, z); t = [cle, m.type === "tEXt" ? new TextDecoder("latin1").decode(m.donnees.subarray(z + 1)) : m.donnees[z + 1] ? "(texte compressé)" : new TextDecoder().decode(m.donnees.subarray(z + 3)).split("\0").slice(2).join("")]; if (/^XML:com\.adobe/.test(cle)) t = null; }
    if (m.type === "zTXt") t = [texte(m.donnees, 0, m.donnees.indexOf(0)), "(texte compressé)"];
    if (m.type === "tIME") { const d = m.donnees; t = ["ModifyDate", new Date(Date.UTC((d[0] << 8) | d[1], d[2] - 1, d[3], d[4], d[5], d[6]))]; }
    blocs.push({ nom: m.type, debut: m.debut, fin: m.fin, retirer: !PNG_GARDER.has(m.type), texte: t });
    fin = m.fin;
  }
  if (fin < o.length) blocs.push({ nom: "Données après l'image", debut: fin, fin: o.length, retirer: true });
  return blocs;
}
function blocsWebp(o) {
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength), limite = Math.min(o.length, 8 + v.getUint32(4, true)), blocs = [];
  let p = 12;
  while (p + 8 <= limite) {
    const nom = texte(o, p, 4).trim(), n = v.getUint32(p + 4, true), fin = p + 8 + n + (n & 1);
    if (p + 8 + n > o.length) throw new ErreurOutil("Ce WebP est incomplet.");
    blocs.push({ nom, debut: p, fin: Math.min(fin, o.length), retirer: !["VP8", "VP8L", "VP8X", "ALPH", "ANIM", "ANMF", "ICCP"].includes(nom) });
    p = fin;
  }
  if (limite < o.length) blocs.push({ nom: "Données après l'image", debut: limite, fin: o.length, retirer: true });
  return blocs;
}
const analyserBlocs = (o, f) => (f.nom === "JPEG" ? blocsJpeg(o) : f.nom === "PNG" ? blocsPng(o) : blocsWebp(o));

// Petit bloc EXIF avec seulement le sens de l'image, sinon la photo s'afficherait couchée.
const orientationSeule = (n) => Uint8Array.from([0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 77, 77, 0, 42, 0, 0, 0, 8, 0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, n, 0, 0, 0, 0, 0, 0]);

export async function nettoyer(octets) {
  const format = formatImage(octets);
  if (!format?.nettoyable) throw new ErreurOutil(`Le format ${format?.nom || "de ce fichier"} peut être lu, mais pas nettoyé ici. Exportez la photo en JPEG, puis recommencez.`);
  const blocs = analyserBlocs(octets, format), garder = blocs.filter((b) => !b.retirer).map((b) => octets.subarray(b.debut, b.fin));
  const retires = blocs.filter((b) => b.retirer).map((b) => ({ nom: b.nom, taille: b.fin - b.debut }));
  let sortie, orientation = 1;
  if (format.nom === "JPEG") {
    orientation = (await exifr.orientation(octets).catch(() => 1)) || 1;
    sortie = coller(Uint8Array.from([0xff, 0xd8]), ...(orientation > 1 && orientation <= 8 ? [orientationSeule(orientation)] : []), ...garder);
  } else if (format.nom === "PNG") sortie = coller(octets.subarray(0, 8), ...garder);
  else {
    sortie = coller(octets.subarray(0, 12), ...garder);
    const v = new DataView(sortie.buffer);
    v.setUint32(4, sortie.length - 8, true);
    if (texte(sortie, 12, 4) === "VP8X") sortie[20] &= ~0x0c; // enlève les drapeaux EXIF et XMP
  }
  return { octets: sortie, format, retires, orientation: orientation > 1 ? orientation : 0 };
}
