"use client";

import { useEffect, useState } from "react";
import { DownloadIcon } from "@/components/ui/icons";
import { promptInstall, useCanInstall } from "@/features/install/install";

/** How long "Plus tard" hides the pop-up while the page stays open. */
const SNOOZE_MS = 10 * 60 * 60 * 1000;

/**
 * Small card fixed at the bottom of every screen, offering to install the app.
 * Shown only when the browser lets the app open its own install window and the
 * app is not installed: no written guide, no voice. "Plus tard" hides it; it
 * comes back after SNOOZE_MS, or as soon as the person leaves the app and
 * returns (page hidden then visible again). Nothing is kept between visits, so
 * a new visit shows it again. On the phone it takes its own room right above the
 * tab bar (the screen above shrinks, so it never hides the microphone); on the
 * web it floats at the bottom left.
 */
export function InstallPopup() {
  const canInstall = useCanInstall();
  const [snoozed, setSnoozed] = useState(false);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!snoozed) return;
    const timer = window.setTimeout(() => setSnoozed(false), SNOOZE_MS);
    function onVisibility() {
      if (document.visibilityState === "visible") setSnoozed(false);
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [snoozed]);

  async function install() {
    // One browser window at a time: a second tap would reuse a consumed event.
    if (asking) return;
    setAsking(true);
    // Accepted: the install state hides the card for good. Dismissed in the
    // browser window (or refused by the browser): same as "Plus tard".
    const accepted = await promptInstall().catch(() => false);
    setAsking(false);
    if (!accepted) setSnoozed(true);
  }

  if (!canInstall || snoozed) return null;

  // Phone: a block between the screen and the tab bar, so the screen above shrinks instead of being covered.
  return (
    <div className="shrink-0 px-md pb-sm web:p-none">
      <aside
        aria-label="Installer Koumakaan"
        className="flex flex-col gap-sm rounded-card border border-border bg-background p-md web:fixed web:shadow-sm web:bottom-md web:left-md web:z-20 web:w-full web:max-w-form"
      >
        <p className="flex items-center gap-sm text-hint font-semibold">
          <span aria-hidden="true" className="shrink-0 text-primary">
            <DownloadIcon />
          </span>
          Installez Koumakaan sur cet appareil
        </p>
        <div className="flex gap-sm">
          <button
            type="button"
            onClick={() => void install()}
            disabled={asking}
            className="flex min-h-touch flex-1 items-center justify-center rounded-action bg-primary px-md text-hint font-bold text-on-primary"
          >
            Installer
          </button>
          <button
            type="button"
            onClick={() => setSnoozed(true)}
            className="flex min-h-touch flex-1 items-center justify-center rounded-action border-2 border-border-strong bg-background px-md text-hint font-semibold text-text"
          >
            Plus tard
          </button>
        </div>
      </aside>
    </div>
  );
}
