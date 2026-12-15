# Thème

Tout le visuel de l'app vient de ce dossier. Les composants n'utilisent que les classes Tailwind tirées de ces jetons (`bg-pular`, `h-language`, `text-label`, `gap-md`...) : jamais une couleur ou une taille écrite à la main.

| Fichier | Rôle |
|---|---|
| `colors.css` | Les couleurs, clair puis sombre |
| `sizes.css` | Les tailles, une fois par classe d'écran |
| `tailwind.css` | Le lien entre ces jetons et les classes Tailwind (aucune valeur) |
| `browser-colors.ts` | Les quelques couleurs lues hors CSS : manifest, barre d'état, icônes |

## La règle des trois couleurs

L'app n'a que **trois couleurs**, celles du drapeau guinéen, en aplats, jamais de dégradé, jamais d'ombre colorée ni de transparence qui fabrique une autre teinte :

| Couleur | Valeur | Sens |
|---|---|---|
| Vert | `#0a7a46` | accepter, garder, action principale, bouton Pular |
| Jaune | `#fcd116` | mise en avant, bouton Soussou (texte toujours sombre dessus) |
| Rouge | `#ce1126` | refuser, erreur, bouton Malinké |

Les boutons de langue prennent ces trois couleurs **à tour de rôle selon leur position** dans la liste de l'api : 1re verte, 2e jaune, 3e rouge, 4e verte, et ainsi de suite (`languageColorAt` dans `src/config/languages.ts`). La couleur `color` envoyée par l'api n'est jamais utilisée, pour garder la règle des trois couleurs. Les jetons `pular`, `soussou` et `malinke` ne sont que les noms des trois couleurs de langue, pas des langues : une langue ajoutée dans le back-office reçoit celle de sa position, avec le bon texte dessus (sombre sur le jaune).

Les **neutres** ne comptent pas comme couleurs : fond, surface, texte, texte atténué, bordure (et le blanc ou le presque noir des textes sur les fonds colorés).

Pour ne pas casser la règle :
- Une nouvelle couleur de l'interface n'existe pas : choisir le vert, le jaune ou le rouge selon le sens ci-dessus, ou un neutre.
- Les valeurs n'existent qu'à deux endroits : `colors.css` et `browser-colors.ts`. Aucune couleur écrite à la main ailleurs dans `src/`.
- Un jeton (`--kk-primary`, `--kk-danger`...) pointe vers `--kk-green`, `--kk-yellow` ou `--kk-red`, jamais vers une valeur nouvelle.
- Les photos de `public/missions/` sont des contenus, pas des éléments d'interface : elles ne suivent pas la palette.
- Pas de dégradé : chercher le mot anglais pour « dégradé » (`grad` + `ient`) dans `src/` et `public/` doit ne rien trouver.

Contrastes vérifiés (WCAG AA : 4,5:1 pour le texte, 3:1 pour les éléments non textuels) : texte blanc sur vert 5,41, texte blanc sur rouge 5,63, texte sombre sur jaune 11,69. Fond sombre contre vert 3,41, jaune 12,52, rouge 3,27 ; fond clair contre vert 4,88, rouge 5,08. Point d'attention : le jaune sur le fond clair ne fait que 1,33:1, le bouton jaune est donc reconnu par son texte, pas par son contour.

## Changer une couleur

Changer une des trois couleurs : modifier `--kk-green`, `--kk-yellow` ou `--kk-red` dans `colors.css` (un seul endroit, light et dark suivent), puis la valeur dans `browser-colors.ts` si c'est le vert, et `npm run icons`. Chaque couleur de fond `--kk-x` a sa couleur de texte `--kk-on-x` : revérifier les contrastes ci-dessus.

## Changer une taille

Modifier la ligne de la classe d'écran voulue dans `sizes.css`, par exemple `--kk-size-language` du bloc « Phone ». Rien d'autre à toucher : tous les boutons de langue suivent.

Classes d'écran : petit téléphone (moins de 360 px, bloc par défaut), téléphone (à partir de 360 px), tablette (à partir de 600 px), grand écran (à partir de 1024 px). La cible tactile `--kk-touch-min` ne descend jamais sous 3rem (48 px).

## Ajouter un jeton

1. Déclarer la valeur dans `colors.css` ou dans chaque bloc de `sizes.css`.
2. L'exposer dans `tailwind.css` (`--color-x`, `--spacing-x`, `--text-x` ou `--radius-x`).
3. Utiliser la classe générée (`bg-x`, `h-x`, `text-x`, `rounded-x`).

## Ajouter une classe d'écran

Ajouter dans `sizes.css` un bloc `@media (min-width: ...)` qui redéfinit toutes les tailles, à sa place dans l'ordre croissant des largeurs, et le noter dans l'en-tête du fichier.
