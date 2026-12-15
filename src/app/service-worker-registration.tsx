"use client";

import { useEffect } from "react";
import { voiceKeys, voiceUrl } from "@/config/voice";
import { useLanguages } from "@/features/languages/languages";

/**
 * Registers public/sw.js, then asks it to keep every interface audio on the
 * phone (MOB-06), including the name audio of each language of the API.
 * Production only: in dev the worker would serve stale pages and assets
 * instead of the live ones.
 */
export function ServiceWorkerRegistration() {
  const { list: languages } = useLanguages();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        const urls = languages
          .flatMap((language) => voiceKeys.map((key) => voiceUrl(key, language)))
          .filter((url) => url !== null && url !== "");
        registration.active?.postMessage({ type: "precache-audio", urls });
      })
      .catch(() => {
        // The app still works online without the worker: nothing to show.
      });
  }, [languages]);

  return null;
}
