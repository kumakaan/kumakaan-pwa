/**
 * The only way screens talk to the person. Plays the audio file of a phrase
 * for the language when it exists, otherwise reads the short French text with
 * the browser voice. Starting a new sound always stops the previous one.
 */
import type { Language } from "@/config/languages";
import { voicePhrases, voiceUrl, type VoiceKey } from "@/config/voice";

// Ends the sound being played and lets its promise finish.
let stopCurrent: (() => void) | null = null;

export function stopSpeaking(): void {
  stopCurrent?.();
  stopCurrent = null;
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
}

/**
 * Unlocks the sound. Browsers block sound until a tap: call this
 * synchronously from the tap handler, then every screen can speak.
 */
export function unlockSound(): void {
  if (typeof speechSynthesis !== "undefined") {
    const silent = new SpeechSynthesisUtterance(" ");
    silent.volume = 0;
    speechSynthesis.speak(silent);
  }
  // Shortest silent WAV file.
  const audio = new Audio(
    "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=",
  );
  audio.play().catch(() => undefined);
}

/** Plays an audio url. Resolves true when played or stopped, false when it cannot play. */
export function playAudioUrl(url: string): Promise<boolean> {
  stopSpeaking();
  return new Promise((resolve) => {
    const audio = new Audio(url);
    stopCurrent = () => {
      audio.pause();
      resolve(true);
    };
    audio.onended = () => resolve(true);
    audio.onerror = () => resolve(false);
    audio.play().catch(() => resolve(false));
  });
}

/** Reads a French text with the browser voice. Resolves when finished or stopped. */
export function speakText(text: string): Promise<void> {
  stopSpeaking();
  if (typeof speechSynthesis === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "fr-FR";
    stopCurrent = resolve;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    speechSynthesis.speak(utterance);
  });
}

/**
 * Says a phrase of the catalogue in the language. `fallbackText` replaces
 * the catalogue text when the audio file is missing.
 */
export async function speak(
  key: VoiceKey,
  language: Language,
  fallbackText: string = voicePhrases[key],
): Promise<void> {
  const url = voiceUrl(key, language);
  const played = url ? await playAudioUrl(url) : false;
  if (!played) await speakText(fallbackText);
}
