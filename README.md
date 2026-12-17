# Kumakaan, application des contributeurs

Application web installable (PWA) avec laquelle les contributeurs prêtent leur voix en pular, en soussou et en malinké. Elle s'utilise à la voix, avec de très gros boutons, et fonctionne sans connexion. Fonctionnalités : `docs/kumakaan-fonctionnalites.md` du dépôt parent.

Next.js 16, React 19, Tailwind CSS 4, Dexie (stockage sur le téléphone), openapi-fetch (appels à l'API).

## Lancer

```bash
npm ci
cp .env.example .env.local
npm run dev
```

L'app répond sur http://localhost:4102 (l'API est sur le port 4100, la plateforme web sur 4101).

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement, port 4102 |
| `npm run build` puis `npm run start` | Version de production, port 4102 |
| `npm run typecheck` | Vérification des types |
| `npm run lint` | ESLint |
| `npm run api:types` | Régénère `src/lib/api/schema.d.ts` depuis `../api/openapi.json` |
| `npm run icons` | Redessine les icônes et les images du logo depuis `public/brand/koumakaan-logo.png` |

Le service worker n'est enregistré qu'en production : pour tester le fonctionnement sans connexion, passer par `npm run build` puis `npm run start`.

## Variables

| Variable | Rôle |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Adresse de l'API, sans `/api/v1` (par exemple `http://localhost:4100`) |

Une variable manquante arrête l'app au chargement avec un message qui la nomme (`src/config/env.ts`).

## Arborescence

```
src/
  app/            routes, manifest, enregistrement du service worker
  components/ui/  composants d'affichage partagés (créés au premier besoin réel) ; brand/ : images du logo générées par scripts/generate-icons.mjs
  features/       un dossier par fonctionnalité (créé avec la fonctionnalité)
  config/         langues, phrases dites, contraintes d'enregistrement, constantes, variables
  theme/          couleurs et tailles, voir src/theme/README.md
  lib/api/        client de l'API et types générés
  lib/db/         tables du téléphone (Dexie)
public/
  sw.js           service worker
  icons/          icônes générées par scripts/generate-icons.mjs
  brand/          logo officiel (source)
  audio/          phrases d'interface, voir public/audio/README.md
scripts/          scripts de développement
```

## Où changer quoi

- Une couleur ou une taille : `src/theme/` (voir son README).
- Les langues viennent de l'api (`src/features/languages`) ; `src/config/languages.ts` ne garde que le repli sans connexion et la correspondance avec les dossiers audio.
- Une phrase dite par l'app : `src/config/voice.ts`, puis les fichiers de `public/audio/`.
- Durées et niveau sonore acceptés : `src/config/recording.ts`.
- Version du consentement, taille d'un lot de missions, points : `src/config/app.ts`.
- Les tables du téléphone : `src/lib/db/database.ts`, toujours par une nouvelle version.

## Régénérer les types de l'API

Après un changement de `../api/openapi.json` :

```bash
npm run api:types
```

Ne jamais modifier `src/lib/api/schema.d.ts` à la main.
