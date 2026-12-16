/**
 * Offline pack of a language (GET /languages/{code}/pack): the voice guides
 * recorded in the language and the regions, kept in Dexie and warmed in the
 * service worker so the app speaks and offers its choices without a
 * connection. The pack is fetched when a language is chosen, at every start
 * and when the connection returns; what is already on the phone is used first.
 */
import { hasPackGuides, setPackGuides } from "@/config/voice";
import { api, apiFileUrl } from "@/lib/api/client";
import { db } from "@/lib/db/database";

/** Asks the service worker (production only) to keep these audios for offline use. */
async function precache(urls: string[]): Promise<void> {
  if (urls.length === 0 || !("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
  try {
    const registration = await navigator.serviceWorker.ready;
    registration.active?.postMessage({ type: "precache-audio", urls });
  } catch {
    // The audios will be fetched when played.
  }
}

/** Puts the pack kept on the phone to use at once, then refreshes it from the API when it can be reached. */
export async function syncLanguagePack(code: string): Promise<void> {
  const kept = await db.languagePack.get(code);
  if (kept) setPackGuides(code, kept.voiceGuides);
  try {
    const { data } = await api.GET("/api/v1/languages/{code}/pack", { params: { path: { code } } });
    if (!data) return;
    const voiceGuides = Object.fromEntries(
      Object.entries(data.voiceGuides).map(([key, path]) => [key, apiFileUrl(path)]),
    );
    await db.languagePack.put({
      code,
      voiceGuides,
      regions: data.options.regions.map(({ code: regionCode, label }) => ({ code: regionCode, label })),
      savedAt: new Date().toISOString(),
    });
    setPackGuides(code, voiceGuides);
    void precache(Object.values(voiceGuides));
  } catch {
    // No connection: the pack on the phone stays.
  }
}

const ensuring = new Map<string, Promise<void>>();

/**
 * Makes the voice guides of a language available without keeping a full
 * offline pack: the copy on the phone, else one fetch of the pack (no audio
 * warming). Used by the language screen, where no language is chosen yet.
 */
export function ensureLanguageGuides(code: string): Promise<void> {
  if (hasPackGuides(code)) return Promise.resolve();
  let pending = ensuring.get(code);
  if (!pending) {
    pending = (async () => {
      const kept = await db.languagePack.get(code).catch(() => undefined);
      if (kept) {
        setPackGuides(code, kept.voiceGuides);
        return;
      }
      try {
        const { data } = await api.GET("/api/v1/languages/{code}/pack", { params: { path: { code } } });
        if (data) {
          setPackGuides(
            code,
            Object.fromEntries(Object.entries(data.voiceGuides).map(([key, path]) => [key, apiFileUrl(path)])),
          );
        }
      } catch {
        // No connection: the name audio is used.
      }
    })().finally(() => ensuring.delete(code));
    ensuring.set(code, pending);
  }
  return pending;
}
