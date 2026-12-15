/**
 * The person on this phone: chosen language (kept in localStorage) and
 * anonymous contributor row (kept in Dexie, SIM-04).
 */
import { useSyncExternalStore } from "react";
import { appConfig } from "@/config/app";
import { languages, type Language, type LanguageId } from "@/config/languages";
import { db } from "@/lib/db/database";

const languageStorageKey = "kumakaan.language";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** Chosen language, or null before the choice (and during server render). */
export function useStoredLanguage(): Language | null {
  const id = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(languageStorageKey),
    () => null,
  );
  return languages.find((language) => language.id === id) ?? null;
}

export function storeLanguage(id: LanguageId): void {
  localStorage.setItem(languageStorageKey, id);
}

/** Stores the consent version and date, and creates the anonymous id on first use (SIM-02, SIM-04). */
export async function acceptConsent(language: LanguageId): Promise<void> {
  const consentedAt = new Date().toISOString();
  const existing = await db.contributor.toCollection().first();
  if (existing) {
    await db.contributor.update(existing.id, {
      language,
      consentVersion: appConfig.consentVersion,
      consentedAt,
    });
    return;
  }
  await db.contributor.add({
    id: crypto.randomUUID(),
    mode: "simple",
    language,
    consentVersion: appConfig.consentVersion,
    consentedAt,
  });
}
