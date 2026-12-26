// Rassemble les fichiers de src/ dans site/. Le résultat s'ouvre avec un simple double-clic sur index.html :
// pas de serveur, donc pas de modules ES ni de fetch (Chrome les bloque sur file://).
import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync, writeFileSync, statSync, readdirSync } from "node:fs";

const racine = new URL("../", import.meta.url).pathname, site = racine + "site/";
rmSync(site, { recursive: true, force: true }); mkdirSync(site + "polices", { recursive: true });
const commun = { bundle: true, minify: true, target: ["chrome111", "firefox121", "safari16.4"], format: "iife", legalComments: "none", loader: { ".svg": "text" }, absWorkingDir: racine };

// Morceaux lourds, chargés seulement quand on en a besoin.
const morceaux = { porte: "src/porte/porte.js", motdepasse: "src/coeur/motdepasse.js", lien: "src/coeur/lien.js", metadonnees: "src/coeur/metadonnees.js", defis: "src/coeur/defis-fichiers.gen.js" };
for (const [nom, entree] of Object.entries(morceaux)) await build({ ...commun, entryPoints: [entree], outfile: `${site}${nom}.js`, globalName: "CoffreMorceau", footer: { js: `(window.Coffre=window.Coffre||{})[${JSON.stringify(nom)}]=CoffreMorceau;` } });

// Le travailleur en arrière-plan est rangé comme du texte, puis lancé depuis un Blob.
const o = await build({ ...commun, entryPoints: ["src/ouvrier.js"], write: false });
writeFileSync(site + "ouvrier.js", `(window.Coffre=window.Coffre||{}).ouvrier=${JSON.stringify(o.outputFiles[0].text)};`);

await build({ ...commun, entryPoints: ["src/app.js"], outfile: site + "app.js" });
await build({ ...commun, entryPoints: ["src/styles/app.css"], outfile: site + "app.css", external: ["*.woff2"] });
cpSync(racine + "node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wdth-normal.woff2", site + "polices/instrument-sans.woff2");
for (const g of [400, 700]) cpSync(`${racine}polices/jetbrains-mono-latin-${g}-normal.woff2`, `${site}polices/jetbrains-mono-${g}.woff2`);
for (const f of readdirSync(site)) if (f.includes(".")) console.log(f.padEnd(18), Math.round(statSync(site + f).size / 1024) + " Ko");
