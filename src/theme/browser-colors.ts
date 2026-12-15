/**
 * Colors read by the browser and the phone outside CSS: the install
 * manifest, the status bar color and the generated icons
 * (scripts/generate-icons.mjs). They copy values of colors.css: change
 * both together. Same rule as colors.css: three colors plus neutrals.
 */
export const browserColors = {
  /** --kk-background, light and dark. */
  backgroundLight: "#f6f3ec",
  backgroundDark: "#151411",
  /** --kk-primary (the green) and --kk-on-primary, used by the icons. */
  primary: "#0a7a46",
  onPrimary: "#ffffff",
} as const;
