"use client";

import { useEffect, useMemo, useState } from "react";
import type { Language } from "@/config/languages";
import type { VoiceKey } from "@/config/voice";
import { readStoredMode } from "@/features/challenger/challenger";
import {
  closeScope,
  createVoiceScope,
  isAutoVoiceSuspended,
  isVoiceLive,
  markVoice,
  openScope,
  playAudioUrl,
  speak,
  speakText,
  stopScope,
  type VoiceResult,
  type VoiceScope,
} from "@/lib/voice/speak";

/** The ways a screen can talk. Every answer tells whether the chain waiting on it may go on ("cancelled" means stop). */
export type VoiceChannel = {
  speak: (key: VoiceKey, language: Language, fallbackText?: string) => Promise<VoiceResult>;
  speakText: (text: string) => Promise<VoiceResult>;
  playAudioUrl: (url: string) => Promise<VoiceResult>;
};

export type ScreenVoice = {
  /**
   * Guidance that starts by itself. Silent for a person with an account
   * (answers "done" at once, so a chain goes on) and while the page was hidden
   * until the next touch (answers "cancelled").
   */
  auto: VoiceChannel;
  /** A sound the person asked for with a touch: always allowed while the page is shown. */
  manual: VoiceChannel;
  /** Stops the sounds of this screen. */
  stop: () => void;
  /** False once the screen is gone: a chain that waited on a voice must not navigate or act then. */
  isAlive: () => boolean;
};

/** Lets automatic guidance through only for a person without an account; the stored mode is the Challenger session. */
async function gate(scope: VoiceScope): Promise<VoiceResult | null> {
  const mark = markVoice(scope);
  if (isAutoVoiceSuspended() || !isVoiceLive(mark)) return "cancelled";
  const mode = await readStoredMode().catch(() => "simple" as const);
  if (isAutoVoiceSuspended() || !isVoiceLive(mark)) return "cancelled";
  return mode === "simple" ? null : "done";
}

function build(scope: VoiceScope): ScreenVoice {
  return {
    auto: {
      speak: async (key, language, fallbackText) =>
        (await gate(scope)) ?? speak(key, language, fallbackText, scope),
      speakText: async (text) => (await gate(scope)) ?? speakText(text, scope),
      playAudioUrl: async (url) => (await gate(scope)) ?? playAudioUrl(url, scope),
    },
    manual: {
      speak: (key, language, fallbackText) => speak(key, language, fallbackText, scope),
      speakText: (text) => speakText(text, scope),
      playAudioUrl: (url) => playAudioUrl(url, scope),
    },
    stop: () => stopScope(scope),
    isAlive: () => scope.active,
  };
}

/**
 * Voice of a screen, tied to its life: when the screen goes away its sound
 * stops and nothing it was waiting to say ever starts. Use `auto` for what the
 * screen says by itself and `manual` for what a touch asks for.
 */
export function useScreenVoice(): ScreenVoice {
  const [scope] = useState(createVoiceScope);
  useEffect(() => {
    openScope(scope);
    return () => closeScope(scope);
  }, [scope]);
  return useMemo(() => build(scope), [scope]);
}
