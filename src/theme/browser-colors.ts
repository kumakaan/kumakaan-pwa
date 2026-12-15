/**
 * Colors read by the browser and the phone outside CSS: the install
 * manifest, the status bar color and the generated icons
 * (scripts/generate-icons.mjs). They copy values of colors.css: change
 * both together.
 */
export const browserColors = {
  /** --kk-background, light and dark. */
  backgroundLight: "#f6f3ec",
  backgroundDark: "#151411",
  /** --kk-primary and --kk-on-primary (light), used by the icons. */
  primary: "#9c3d1a",
  onPrimary: "#ffffff",
} as const;
