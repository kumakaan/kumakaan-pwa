# Thème

Tout le visuel de l'app vient de ce dossier. Les composants n'utilisent que les classes Tailwind tirées de ces jetons (`bg-pular`, `h-language`, `text-label`, `gap-md`, `rounded-card`...) : jamais une couleur ou une taille écrite à la main, jamais de valeur Tailwind arbitraire (`[...]`).

| Fichier | Rôle |
|---|---|
| `colors.css` | Les couleurs : clair par défaut, sombre seulement sur choix |
| `sizes.css` | Les tailles et les rayons, une fois par classe d'écran |
| `motion.css` | Les animations (ondes, pulsation du REC), utilisées seulement avec `motion-safe:` |
| `tailwind.css` | Le lien entre ces jetons et les classes Tailwind (aucune valeur) |
| `browser-colors.ts` | Les quelques couleurs lues hors CSS : manifest, barre d'état, icônes |

Police : Poppins (400 textes, 600 boutons, 700 titres), chargée par `next/font/google` dans `app/layout.tsx`, hébergée avec l'app donc disponible hors connexion.

## Les couleurs de la charte (D49, D52)

La page est **blanche et claire par défaut, même quand le téléphone est en sombre**. Le mode sombre n'existe que sur choix explicite (interrupteur dans « Mon espace », `data-theme="dark"` sur `<html>`, `features/theme/theme.ts`). La charte est un **accent** : plus aucun grand aplat vert foncé.

Valeurs brutes, identiques en clair et en sombre : vert clair `#1A9A64`, vert principal `#0C5A3B`, vert foncé `#052A1C`, rouge Guinée `#CE1126`, jaune `#E5A500`, vert `#009460` (ondes), doré clair `#F6D27A`, doré `#D9A441`, texte doré sur clair `#7A5414`, rouge REC `#E0142E`, crème `#F7F4EC`, blanc.

Aplats uniquement : jamais de dégradé, **aucune ombre** (seul `shadow-none` existe). Les surfaces se distinguent par une bordure fine (`border`, `#E4EDE7`) ou un aplat léger (`surface`, crème), jamais les deux. Rayons : 8 px pour les boutons et champs (`rounded-control`, `rounded-action`), 12 px pour les cartes (`rounded-card`) ; le cercle est réservé au bouton d'enregistrement et aux pastilles (`rounded-pill`, `rounded-full`).

Rôles des jetons :
- `background` : le fond de page (blanc). `surface` : panneaux légers (crème). `border` : bordure fine décorative. `border-strong` : bord des champs et des boutons contour (3:1 minimum).
- `primary` (vert principal, texte blanc) : action principale et « oui » (`success`). `active` : contours et icônes, jamais de texte blanc dessus sauf grand texte gras.
- `accent` (doré, texte vert foncé, jamais de blanc dessus) : pastille de points, bouton « Gagner des points », progression. `accent-text` : texte doré, `#7A5414` en clair, doré clair en sombre.
- `danger` : « non », refus. `error-text`, `success-text` : textes d'erreur et de succès.
- `rec` : **uniquement** le bouton d'enregistrement et son point rouge (D50), entouré d'un anneau doré clair qui pulse en taille.
- `wave-red`, `wave-yellow`, `wave-green` : les trois couleurs du motif d'ondes (`components/ui/waves.tsx`).

### Couleurs de langue (D43, D49)

Les boutons de langue prennent trois couleurs **à tour de rôle selon leur position** (`languageColorAt`) : 1re vert principal (texte blanc), 2e doré (texte vert foncé), 3e rouge Guinée (texte blanc), puis on recommence. Les jetons `pular`, `soussou`, `malinke` sont des noms de couleurs, pas des langues. En sombre, le vert et le rouge s'éclaircissent (`#2FB47D`, `#FF7B89`) avec du vert foncé dessus.

### Contrastes calculés (WCAG AA : 4,5:1 le texte, 3:1 le non textuel et le grand texte)

Clair (fond blanc) :

| Paire | Ratio | Usage |
|---|---|---|
| Texte `#052A1C` sur blanc | 15,50 | texte courant |
| Atténué `#4A5D54` sur blanc / sur crème | 7,04 / 6,40 | texte secondaire |
| Blanc sur `#0C5A3B` | 8,26 | boutons verts, onglet actif (vert sur blanc 8,26) |
| `#052A1C` sur doré `#D9A441` | 6,89 | pastille de points |
| `#7A5414` sur blanc / sur crème | 6,76 / 6,15 | chiffres de points |
| Blanc sur rouge `#CE1126` | 5,63 | « non », langue rouge |
| Rouge `#CE1126` sur blanc / sur crème | 5,63 / 5,12 | texte d'erreur |
| Blanc sur REC `#E0142E` | 4,87 | bouton d'enregistrement |
| `#6B7D73` sur blanc | 4,37 | bord des champs (3:1 requis) |
| `#E4EDE7` sur blanc | 1,18 | bordure décorative seule, jamais porteuse de sens |

Sombre (choisi par la personne) :

| Paire | Ratio | Usage |
|---|---|---|
| Texte `#F2F6F3` sur `#0F1713` / sur `#17231D` | 16,71 / 14,87 | texte courant |
| Atténué `#A9BDB2` sur `#0F1713` / sur `#17231D` | 9,21 / 8,19 | texte secondaire |
| Vert foncé `#052A1C` sur `#2FB47D` | 5,87 | boutons verts, langue verte |
| `#2FB47D` sur `#0F1713` | 6,90 | onglet actif, contours |
| `#052A1C` sur `#FF7B89` | 6,24 | « non », langue rouge |
| Doré clair `#F6D27A` sur `#0F1713` / sur `#17231D` | 12,51 / 11,14 | texte doré |
| `#FF9AA6` sur `#0F1713` | 9,05 | texte d'erreur |
| `#7FD9AE` sur `#0F1713` | 10,79 | texte de succès |
| `#6F8A7B` sur `#0F1713` / sur `#17231D` | 4,86 / 4,32 | bord des champs |
| `#052A1C` sur doré `#D9A441` | 6,89 | pastille de points |

Pour ne pas casser les règles :
- Une nouvelle couleur de l'interface n'existe pas : choisir un jeton existant selon son rôle.
- Les valeurs n'existent qu'à deux endroits : `colors.css` et `browser-colors.ts`. Aucune couleur écrite à la main ailleurs dans `src/`.
- Les photos de `public/missions/` sont des contenus, pas des éléments d'interface : elles ne suivent pas la palette.
- Pas de dégradé : chercher le mot anglais pour « dégradé » (`grad` + `ient`) dans `src/` et `public/` doit ne rien trouver.

## Changer une couleur

1. Modifier la valeur brute (`--kk-green-main`, `--kk-gold`...) dans `colors.css` : les jetons de rôle suivent, en clair comme en sombre. Pour un neutre, modifier le bloc clair et le bloc `:root[data-theme="dark"]`.
2. Si c'est le fond ou le vert principal, reporter la valeur dans `browser-colors.ts`, puis lancer `npm run icons`.
3. Revérifier les contrastes de la table ci-dessus pour chaque paire fond et `on-*` touchée.

## Changer une taille

Modifier la ligne de la classe d'écran voulue dans `sizes.css`, par exemple `--kk-size-language` du bloc « Phone ». Rien d'autre à toucher : tous les boutons de langue suivent. Les rayons sont par rôle (`control`, `action`, `card`, `pill`).

Classes d'écran : petit téléphone (moins de 360 px, bloc par défaut), téléphone (à partir de 360 px), tablette (à partir de 600 px), grand écran (à partir de 1024 px). Toute cible tactile fait au moins 3,5 rem (56 px, `touch`) ; l'action principale d'un écran est bien plus grande (`main`, `choice`, `mic`). La barre d'onglets du bas (`features/navigation/tab-bar.tsx`) n'apparaît qu'après le premier parcours.

## Ajouter un jeton

1. Déclarer la valeur dans `colors.css` ou dans chaque bloc de `sizes.css`.
2. L'exposer dans `tailwind.css` (`--color-x`, `--spacing-x`, `--text-x`, `--radius-x` ou `--shadow-x`).
3. Utiliser la classe générée (`bg-x`, `h-x`, `text-x`, `rounded-x`, `shadow-x`).

## Ajouter une classe d'écran

Ajouter dans `sizes.css` un bloc `@media (min-width: ...)` qui redéfinit toutes les tailles, à sa place dans l'ordre croissant des largeurs, et le noter dans l'en-tête du fichier.
