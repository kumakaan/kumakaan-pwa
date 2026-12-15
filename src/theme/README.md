# Thème

Tout le visuel de l'app vient de ce dossier. Les composants n'utilisent que les classes Tailwind tirées de ces jetons (`bg-pular`, `h-language`, `text-label`, `gap-md`...) : jamais une couleur ou une taille écrite à la main.

| Fichier | Rôle |
|---|---|
| `colors.css` | Les couleurs, clair puis sombre |
| `sizes.css` | Les tailles, une fois par classe d'écran |
| `tailwind.css` | Le lien entre ces jetons et les classes Tailwind (aucune valeur) |
| `browser-colors.ts` | Les quelques couleurs lues hors CSS : manifest, barre d'état, icônes |

## Changer une couleur

Modifier la ligne dans `colors.css`, dans le bloc clair et dans le bloc sombre. Chaque couleur de fond `--kk-x` a sa couleur de texte `--kk-on-x` : vérifier le contraste (au moins 4,5:1 pour le texte, 3:1 entre un bouton et le fond de l'écran). Si la couleur est aussi dans `browser-colors.ts`, la changer aux deux endroits, puis `npm run icons`.

## Changer une taille

Modifier la ligne de la classe d'écran voulue dans `sizes.css`, par exemple `--kk-size-language` du bloc « Phone ». Rien d'autre à toucher : tous les boutons de langue suivent.

Classes d'écran : petit téléphone (moins de 360 px, bloc par défaut), téléphone (à partir de 360 px), tablette (à partir de 600 px), grand écran (à partir de 1024 px). La cible tactile `--kk-touch-min` ne descend jamais sous 3rem (48 px).

## Ajouter un jeton

1. Déclarer la valeur dans `colors.css` ou dans chaque bloc de `sizes.css`.
2. L'exposer dans `tailwind.css` (`--color-x`, `--spacing-x`, `--text-x` ou `--radius-x`).
3. Utiliser la classe générée (`bg-x`, `h-x`, `text-x`, `rounded-x`).

## Ajouter une classe d'écran

Ajouter dans `sizes.css` un bloc `@media (min-width: ...)` qui redéfinit toutes les tailles, à sa place dans l'ordre croissant des largeurs, et le noter dans l'en-tête du fichier.
