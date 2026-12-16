# Thème

Tout le visuel de l'app vient de ce dossier. Les composants n'utilisent que les classes Tailwind tirées de ces jetons (`bg-lang-green`, `h-language`, `text-label`, `gap-md`, `rounded-card`...) : jamais une couleur ou une taille écrite à la main, jamais de valeur Tailwind arbitraire (`[...]`).

| Fichier | Rôle |
|---|---|
| `colors.css` | Les couleurs : clair par défaut, sombre seulement sur choix |
| `sizes.css` | Les tailles et les rayons, une fois par classe d'écran |
| `motion.css` | Les animations (ondes, pulsation du REC), utilisées seulement avec `motion-safe:` |
| `tailwind.css` | Le lien entre ces jetons et les classes Tailwind (aucune valeur) |
| `browser-colors.ts` | Les quelques couleurs lues hors CSS : manifest, barre d'état |

Police : Poppins (400 textes, 600 boutons, 700 titres), chargée par `next/font/google` dans `app/layout.tsx`, hébergée avec l'app donc disponible hors connexion.

## Les couleurs de la charte (D54)

Palette officielle du logo Koumakaan. La page est **blanche et claire par défaut, même quand le téléphone est en sombre**. Le mode sombre n'existe que sur choix explicite (interrupteur dans « Mon profil », `data-theme="dark"` sur `<html>`, `features/theme/theme.ts`).

Valeurs brutes, identiques en clair et en sombre : vert foncé `#0B6B12` (action principale), vert clair `#229C17` (contours, icônes, barre de l'onglet actif), vert surlignage `#29AD20`, jaune or `#FECF06`, orange `#FDA604`, encre `#052E0A` (texte sur fond clair, et texte posé sur jaune, orange ou vert clair), rouge Guinée `#CE1126` (erreurs, « non »), rouge REC `#E0142E`, texte doré sur clair `#7A5414`, crème `#F7F4EC`, blanc. En sombre, le vert s'éclaircit (`#3FBF4A`) avec de l'encre dessus.

Aplats uniquement : jamais de dégradé (les dégradés du logo ne sont pas repris en interface), **aucune ombre** (seul `shadow-none` existe). Les surfaces se distinguent par une bordure fine (`border`) ou un aplat léger (`surface`, crème), jamais les deux. Rayons : 8 px pour les boutons et champs (`rounded-control`, `rounded-action`), 12 px pour les cartes (`rounded-card`) ; le cercle est réservé au bouton d'enregistrement et aux pastilles (`rounded-pill`, `rounded-full`). Le rouge ne sert qu'au bouton REC et aux erreurs (« non » est un refus, donc rouge d'erreur).

Rôles des jetons :
- `background` : le fond de page (blanc). `surface` : panneaux légers (crème). `border` : bordure fine décorative. `border-strong` : bord des champs et des boutons contour (3:1 minimum).
- `primary` (vert foncé, texte blanc) : action principale et « oui » (`success`). `active` : contours et icônes, jamais du texte.
- `accent` (jaune, texte encre, jamais de blanc dessus) : pastille de points, bouton « Gagner des points », progression. `accent-text` : texte doré, `#7A5414` en clair, jaune en sombre.
- `danger` : « non », refus. `error-text`, `success-text` : textes d'erreur et de succès.
- `rec` : **uniquement** le bouton d'enregistrement et son point rouge, entouré d'un anneau jaune qui pulse en taille.

### Couleurs de langue

Les boutons de langue prennent quatre couleurs **à tour de rôle selon leur position** (`languageColorAt`) : 1re vert foncé (texte blanc), 2e jaune (texte encre), 3e orange (texte encre), 4e vert clair `#29AD20` (texte encre), puis on recommence. Les jetons `lang-green`, `lang-yellow`, `lang-orange`, `lang-leaf` sont des noms de couleurs, pas des langues : la liste des langues vient de l'api. En sombre, seul le vert change (`#3FBF4A`, texte encre).

### Contrastes calculés (WCAG AA : 4,5:1 le texte, 3:1 le non textuel et le grand texte)

Clair (fond blanc) :

| Paire | Ratio |
|---|---|
| Texte encre `#052E0A` sur blanc | 14,98 |
| Atténué `#4A5D54` sur blanc / sur crème | 7,04 / 6,40 |
| Blanc sur vert foncé `#0B6B12` (boutons, langue 1) | 6,72 |
| Vert foncé sur crème (onglet actif) | 6,11 |
| Encre sur jaune `#FECF06` (points, langue 2) | 10,09 |
| Encre sur orange `#FDA604` (langue 3) | 7,59 |
| Encre sur vert clair `#29AD20` (langue 4) | 5,06 |
| Vert clair `#229C17` sur blanc (non texte : barre, icônes) | 3,60 |
| Texte doré `#7A5414` sur blanc / sur crème | 6,76 / 6,15 |
| Blanc sur rouge `#CE1126` (« non ») et rouge sur blanc (erreurs) | 5,63 |
| Blanc sur REC `#E0142E` | 4,87 |
| Bord `#6B7D73` sur blanc (non texte) | 4,37 |

Sombre (choisi par la personne, fond `#0F1713`, surface `#17231D`) :

| Paire | Ratio |
|---|---|
| Texte `#F2F6F3` sur fond | 16,71 |
| Atténué `#A9BDB2` sur fond / sur surface | 9,21 / 8,19 |
| Encre sur vert `#3FBF4A` (boutons, langue 1) | 6,25 |
| Vert `#3FBF4A` sur fond (onglet actif) | 7,60 |
| Encre sur jaune / orange / vert clair | 10,09 / 7,59 / 5,06 |
| Jaune `#FECF06` sur fond / sur surface (texte doré) | 12,27 / 10,92 |
| Encre sur rouge `#FF7B89` (« non ») | 6,03 |
| Erreur `#FF9AA6` sur fond | 9,05 |
| Succès `#7FD9AE` sur fond | 10,79 |
| Bord `#6F8A7B` sur fond / sur surface (non texte) | 4,86 / 4,32 |
| Blanc sur REC `#E0142E` | 4,87 |

Pour ne pas casser les règles :
- Une nouvelle couleur de l'interface n'existe pas : choisir un jeton existant selon son rôle.
- Les valeurs n'existent qu'à deux endroits : `colors.css` et `browser-colors.ts`. Aucune couleur écrite à la main ailleurs dans `src/`.
- Les photos de `public/missions/` sont des contenus, pas des éléments d'interface : elles ne suivent pas la palette.
- Pas de dégradé : chercher le mot anglais pour « dégradé » (`grad` + `ient`) dans `src/` et `public/` doit ne rien trouver.

## Changer une couleur

1. Modifier la valeur brute (`--kk-green-dark`, `--kk-yellow`...) dans `colors.css` : les jetons de rôle suivent, en clair comme en sombre. Pour un neutre, modifier le bloc clair et le bloc `:root[data-theme="dark"]`.
2. Si c'est le fond, reporter la valeur dans `browser-colors.ts`.
3. Revérifier les contrastes de la table ci-dessus pour chaque paire fond et `on-*` touchée.

## Changer une taille

Modifier la ligne de la classe d'écran voulue dans `sizes.css`, par exemple `--kk-size-language` du bloc « Phone ». Rien d'autre à toucher : tous les boutons de langue suivent. Les rayons sont par rôle (`control`, `action`, `card`, `pill`).

Classes d'écran : petit téléphone (moins de 360 px, bloc par défaut), téléphone (à partir de 360 px), web (à partir de 768 px, tablette et ordinateur) et grand écran (à partir de 1024 px). **Mobile** (moins de 768 px) : grand, chaleureux, voix d'abord, toute cible tactile fait au moins 3,5 rem (56 px, `touch`), onglets en bas. **Web** (768 px et plus) : mise en page compacte pour la souris, cibles de 2,75 rem, onglets remplacés par un rail à gauche (`features/navigation`), grilles à plusieurs colonnes ; les classes Tailwind `web:` et `wide:` ne s'appliquent qu'à partir de ces largeurs. L'en-tête et le corps d'un écran partagent la même colonne (`components/ui/page-shell.tsx`), donc le même alignement.

## Ajouter un jeton

1. Déclarer la valeur dans `colors.css` ou dans chaque bloc de `sizes.css`.
2. L'exposer dans `tailwind.css` (`--color-x`, `--spacing-x`, `--text-x`, `--radius-x` ou `--shadow-x`).
3. Utiliser la classe générée (`bg-x`, `h-x`, `text-x`, `rounded-x`, `shadow-x`).

## Ajouter une classe d'écran

Ajouter dans `sizes.css` un bloc `@media (min-width: ...)` qui redéfinit toutes les tailles, à sa place dans l'ordre croissant des largeurs, et le noter dans l'en-tête du fichier.
