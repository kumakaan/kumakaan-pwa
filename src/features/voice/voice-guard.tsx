"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import { resumeAutoVoice, stopSpeaking, suspendAutoVoice } from "@/lib/voice/speak";

/**
 * Mounted once in the root layout. Whatever is being said stops the moment the
 * person leaves the screen, hides the tab, or closes or backgrounds the page,
 * and nothing starts again by itself when they come back: the screens stay
 * silent until the next touch.
 */
export function VoiceGuard() {
  const pathname = usePathname();

  // Before the new screen runs its own effects, so its voice is never cut.
  useLayoutEffect(() => {
    stopSpeaking();
  }, [pathname]);

  useEffect(() => {
    function silence() {
      suspendAutoVoice();
      stopSpeaking();
    }
    function onVisibility() {
      if (document.visibilityState === "hidden") silence();
    }
    function onTouch() {
      resumeAutoVoice();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", silence);
    document.addEventListener("freeze", silence);
    window.addEventListener("pointerdown", onTouch, true);
    window.addEventListener("keydown", onTouch, true);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", silence);
      document.removeEventListener("freeze", silence);
      window.removeEventListener("pointerdown", onTouch, true);
      window.removeEventListener("keydown", onTouch, true);
    };
  }, []);

  return null;
}
