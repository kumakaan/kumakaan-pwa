"use client";

import { useSyncExternalStore } from "react";
import { browserColors } from "@/theme/browser-colors";

export type Theme = "light" | "dark";

const themeStorageKey = "kumakaan.theme";
const themeChangedEvent = "kumakaan:theme-changed";

/**
 * Runs in the page head before the first paint, so a person who chose the
 * dark mode never sees a white flash. Light is the default, whatever the
 * phone itself uses.
 */
export const themeInitScript = `try{if(localStorage.getItem("${themeStorageKey}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;

function subscribe(onChange: () => void): () => void {
  window.addEventListener(themeChangedEvent, onChange);
  return () => window.removeEventListener(themeChangedEvent, onChange);
}

/** The theme in use: light unless the person chose dark. */
export function useTheme(): Theme {
  return useSyncExternalStore(
    subscribe,
    () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
    () => "light",
  );
}

/** Keeps the choice on the phone and applies it at once. */
export function setTheme(theme: Theme): void {
  try {
    if (theme === "dark") localStorage.setItem(themeStorageKey, "dark");
    else localStorage.removeItem(themeStorageKey);
  } catch {
    // The choice only lasts for this visit when the phone refuses to store it.
  }
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? browserColors.backgroundDark : browserColors.backgroundLight);
  window.dispatchEvent(new Event(themeChangedEvent));
}
