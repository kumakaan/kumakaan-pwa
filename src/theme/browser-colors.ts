/**
 * Colors read by the browser and the phone outside CSS: the install
 * manifest, the status bar color and the generated icons
 * (scripts/generate-icons.mjs). They copy values of colors.css: change
 * both together.
 */
export const browserColors = {
  /** --kk-background, light (the default, even when the phone is dark). */
  backgroundLight: "#ffffff",
  /** --kk-background, dark (only when the person chooses it). */
  backgroundDark: "#0f1713",
  /** --kk-primary (the main green) and --kk-on-primary, used by the icons. */
  primary: "#0c5a3b",
  onPrimary: "#ffffff",
} as const;
