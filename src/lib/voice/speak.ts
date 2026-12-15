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
  const played = await playAudioUrl(voiceUrl(key, language));
  if (!played) await speakText(fallbackText);
}
