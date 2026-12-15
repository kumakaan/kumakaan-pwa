/**
 * Colors read by the browser and the phone outside CSS: the install
 * manifest and the status bar color. They copy values of colors.css: change
 * both together.
 */
export const browserColors = {
  /** --kk-background, light (the default, even when the phone is dark). */
  backgroundLight: "#ffffff",
  /** --kk-background, dark (only when the person chooses it). */
  backgroundDark: "#0f1713",
  /** --kk-primary (dark green of the charter), the theme color of the installed app. */
  primary: "#0b6b12",
} as const;
