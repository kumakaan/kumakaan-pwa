/**
 * The only way screens talk to the person. Plays the audio file of a phrase
 * for the language when it exists; when it does not, nothing is said (no
 * synthetic voice, no request).
 *
 * One sound at a time in the whole app: starting a new sound ends the previous
 * one (its promise finishes, the chain that waited for it may go on). Stopping
 * on purpose (leaving a screen, hiding the tab, closing the page) cancels: the
 * promise answers "cancelled" and nothing waiting on it may start another
 * sound. Every call checks, right before it would start a sound, that it was
 * not cancelled in the meantime, so no voice starts late.
 */
import type { Language } from "@/config/languages";
import { voiceUrl, type VoiceKey } from "@/config/voice";

/**
 * How a sound ended. done: played to the end, replaced by a newer sound, or
 * there was nothing to play. failed: the audio file cannot play. cancelled:
 * stopped on purpose, so the chain that waited for it must stop too.
 */
export type VoiceResult = "done" | "failed" | "cancelled";

/** Ties the sounds of one screen together: leaving the screen cancels them all. */
export type VoiceScope = { active: boolean; epoch: number };

export function createVoiceScope(): VoiceScope {
  return { active: true, epoch: 0 };
}

// Every call to stopSpeaking moves this on: calls started before it never start a sound.
let epoch = 0;

// Set when the page is hidden: the screens stay silent until the person touches the page again.
let autoSuspended = false;

export function suspendAutoVoice(): void {
  autoSuspended = true;
}

export function resumeAutoVoice(): void {
  autoSuspended = false;
}

export function isAutoVoiceSuspended(): boolean {
  return autoSuspended;
}

type Playing = { scope?: VoiceScope; end: (result: VoiceResult) => void };
let current: Playing | null = null;

/** What a call remembers when it begins, to know later whether it was cancelled. */
export type VoiceMark = { epoch: number; scope?: VoiceScope; scopeEpoch: number };

export function markVoice(scope?: VoiceScope): VoiceMark {
  return { epoch, scope, scopeEpoch: scope?.epoch ?? 0 };
}

/** False once the call was cancelled, its screen left, or the page hidden. */
export function isVoiceLive(mark: VoiceMark): boolean {
  if (mark.epoch !== epoch) return false;
  if (mark.scope && (!mark.scope.active || mark.scope.epoch !== mark.scopeEpoch)) return false;
  return typeof document === "undefined" || document.visibilityState !== "hidden";
}

/** A newer sound takes over: the previous one ends and its chain may go on. */
function replaceCurrent(): void {
  const playing = current;
  current = null;
  playing?.end("done");
}

/** Stops every sound of the app, and cancels the calls still waiting to start one. */
export function stopSpeaking(): void {
  epoch += 1;
  const playing = current;
  current = null;
  playing?.end("cancelled");
}

/** The screen is shown again (strict mode mounts twice): its sounds are allowed. */
export function openScope(scope: VoiceScope): void {
  scope.active = true;
}

/** The screen is gone: nothing it says or waits to say may start any more. */
export function closeScope(scope: VoiceScope): void {
  scope.active = false;
  stopScope(scope);
}

/** Stops the sounds of one screen only, and cancels its calls still waiting. */
export function stopScope(scope: VoiceScope): void {
  scope.epoch += 1;
  if (current?.scope !== scope) return;
  const playing = current;
  current = null;
  playing.end("cancelled");
}

/**
 * Unlocks the sound. Browsers block sound until a tap: call this
 * synchronously from the tap handler, then every screen can speak.
 */
export function unlockSound(): void {
  // Shortest silent WAV file.
  const audio = new Audio(
    "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=",
  );
  audio.play().catch(() => undefined);
}

const AUDIO_START_TIMEOUT_MS = 8000;

function playMarked(url: string, mark: VoiceMark): Promise<VoiceResult> {
  if (!isVoiceLive(mark)) return Promise.resolve("cancelled");
  replaceCurrent();
  return new Promise((resolve) => {
    const audio = new Audio(url);
    let settled = false;
    // A file stuck loading (slow network, no error event) must not keep the
    // screen waiting forever: treat it as failed if it has not started in time.
    const startTimeout = setTimeout(() => playing.end("failed"), AUDIO_START_TIMEOUT_MS);
    audio.onplaying = () => clearTimeout(startTimeout);
    const playing: Playing = {
      scope: mark.scope,
      end: (result) => {
        if (settled) return;
        settled = true;
        clearTimeout(startTimeout);
        audio.pause();
        if (current === playing) current = null;
        resolve(result);
      },
    };
    current = playing;
    audio.onended = () => playing.end("done");
    audio.onerror = () => playing.end("failed");
    audio.play().catch(() => playing.end("failed"));
  });
}

/** Plays an audio url. Answers "failed" when it cannot play. */
export function playAudioUrl(url: string, scope?: VoiceScope): Promise<VoiceResult> {
  return playMarked(url, markVoice(scope));
}

/**
 * Says a phrase of the catalogue in the language. Without an audio file the
 * call ends at once, silently, with "done" so the chain waiting on it goes on.
 * An audio that cannot play ends in silence too ("failed").
 */
export async function speak(
  key: VoiceKey,
  language: Language,
  scope?: VoiceScope,
): Promise<VoiceResult> {
  const mark = markVoice(scope);
  const url = voiceUrl(key, language);
  if (!url) return isVoiceLive(mark) ? "done" : "cancelled";
  return playMarked(url, mark);
}
