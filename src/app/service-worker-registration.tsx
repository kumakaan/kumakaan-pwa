"use client";

import { useEffect } from "react";
import { languages } from "@/config/languages";
import { voiceKeys, voiceUrl } from "@/config/voice";

/**
 * Registers public/sw.js, then asks it to keep every interface audio on the
 * phone (MOB-06). Production only: in dev the worker would serve stale
 * pages and assets instead of the live ones.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        const urls = languages.flatMap((language) => voiceKeys.map((key) => voiceUrl(key, language)));
        registration.active?.postMessage({ type: "precache-audio", urls });
      })
      .catch(() => {
        // The app still works online without the worker: nothing to show.
      });
  }, []);

  return null;
}
