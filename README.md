# Coffre à outils cyber

Dix outils de cybersécurité dans une seule page, derrière une porte de coffre en 3D. Tout est calculé dans le navigateur : la page a l'interdiction technique de contacter Internet (`connect-src 'none'`).

## Lancer

Double-cliquez sur `index.html`. Rien à installer. Gardez le dossier `site/` à côté.

## Les outils

| Outil | Ce qu'il fait |
|---|---|
| Password Lab | teste un mot de passe morceau par morceau, compare deux attaquants, crée des mots de passe et des phrases |
| URL Analyzer | découpe une adresse et relève les pièges, sans la visiter |
| Hash Lab | SHA-256, SHA-512, SHA-1, MD5, comparaison de deux fichiers, effet avalanche |
| File Encryption | chiffre et rouvre un fichier (AES-256-GCM, clé par Argon2id) |
| Steganography Lab | cache un message dans une image PNG, avec mot de passe si besoin |
| Privacy Cleaner | montre puis retire les métadonnées d'une photo, sans toucher aux pixels |
| QR Inspector | lit un QR code depuis une image, sans l'ouvrir |
| Classical Crypto Lab | César et Vigenère, avec roue, force brute et tableau animé |
| JWT Inspector | décode un jeton et signale ce qui ne devrait pas y être |
| Encoder | Base64, hexadécimal, binaire, URL |

Et aussi : 10 défis avec niveaux et badges, trois thèmes, favoris, et une recherche avec **Ctrl + K** (elle comprend `hash bonjour`, `lien https://…`, `encoder …`).

## Modifier le code

Il faut Node.js 22 ou plus.

```
npm install
npm run construire     # refait le dossier site/ à partir de src/
npm test               # tests des calculs et des 10 défis
npm run test:page      # essaie toute la page dans Chrome
```

| Dossier | Rôle |
|---|---|
| `src/coeur/` | les calculs, sans rien d'affiché : c'est la partie testée |
| `src/outils/` | une page par outil, et `liste.js`, le catalogue |
| `src/interface/` | boutons, thèmes, recherche, progression |
| `src/porte/` | la porte 3D |
| `src/ouvrier.js` | les longs calculs, en arrière-plan |
| `site/` | le résultat, fabriqué par `npm run construire` |

Pour ajouter un outil : une fiche dans `src/outils/liste.js`, une page à côté, une ligne dans `src/app.js`.

## Bibliothèques

| Nom | Pourquoi |
|---|---|
| three | la porte en 3D |
| hash-wasm | Argon2id et les empreintes de gros fichiers, que le navigateur ne sait pas faire |
| @zxcvbn-ts | reconnaître les mots, prénoms et suites dans un mot de passe |
| tldts, punycode | trouver le vrai domaine (`.co.uk`, lettres spéciales) |
| jsqr | lire un QR code |
| exifr | lire les métadonnées |
| lucide-static, Instrument Sans, JetBrains Mono | icônes et polices |

AES-GCM vient du navigateur (WebCrypto). Le format `.coffre` est décrit en haut de `src/coeur/chiffrement.js`.

## Limites à connaître

- Mot de passe d'un fichier `.coffre` perdu : fichier perdu.
- Les temps d'attaque sont des ordres de grandeur, avec les hypothèses affichées à l'écran.
- Une adresse sans signe suspect peut quand même être une arnaque.
- Un jeton décodé n'est pas un jeton vérifié.
- Les photos HEIC, AVIF et TIFF se lisent mais ne se nettoient pas.
- Un message caché ne survit pas à une conversion en JPEG ni à un envoi en mode photo.

`scripts/fabriquer-defis.mjs` contient les réponses des défis.
