"use client";

import { MoonIcon } from "@/components/ui/icons";
import { setTheme, useTheme } from "@/features/theme/theme";

/** Discreet switch for the dark mode, shown in the personal space only. */
export function ThemeSwitch() {
  const theme = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className="flex min-h-touch w-full items-center gap-sm text-start text-hint font-semibold"
    >
      <MoonIcon />
      <span className="flex-1">Mode sombre</span>
      <span
        aria-hidden="true"
        className={`flex h-icon w-key shrink-0 items-center rounded-pill px-xs ${dark ? "justify-end bg-primary" : "justify-start bg-border-strong"}`}
      >
        <span className="size-md rounded-full bg-background" />
      </span>
    </button>
  );
}
