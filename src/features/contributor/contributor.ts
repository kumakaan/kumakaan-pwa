/**
 * The person on this phone: chosen language (kept in localStorage) and
 * anonymous contributor row (kept in Dexie, SIM-04).
 */
import { useSyncExternalStore } from "react";
import { appConfig } from "@/config/app";
import { languages, type Language, type LanguageId } from "@/config/languages";
import { api } from "@/lib/api/client";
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

/** True when the person already chose a language and gave the current consent on this phone. */
export async function hasLanguageAndConsent(): Promise<boolean> {
  if (!localStorage.getItem(languageStorageKey)) return false;
  const contributor = await db.contributor.toCollection().first();
  return contributor?.consentVersion === appConfig.consentVersion;
}

/**
 * "registered": the API knows this phone. "later": no connection or a
 * temporary problem, the registration is replayed later. "refused": the API
 * will not accept it as it is.
 */
export type RegistrationOutcome = "registered" | "later" | "refused";

/** Stores the consent version and date, and creates the anonymous id on first use (SIM-02, SIM-04). */
export async function acceptConsent(language: LanguageId): Promise<RegistrationOutcome> {
  const consentedAt = new Date().toISOString();
  const existing = await db.contributor.toCollection().first();
  if (existing) {
    await db.contributor.update(existing.id, {
      language,
      consentVersion: appConfig.consentVersion,
      consentedAt,
    });
  } else {
    await db.contributor.add({
      id: crypto.randomUUID(),
      mode: "simple",
      language,
      consentVersion: appConfig.consentVersion,
      consentedAt,
    });
  }
  return registerContributor();
}

/**
 * Registers the phone with the API once consent is given, and keeps the
 * token it returns. Does nothing when the phone already has its token, so
 * it is safe to call at every start and every return of the connection.
 */
export async function registerContributor(): Promise<RegistrationOutcome> {
  const contributor = await db.contributor.toCollection().first();
  if (!contributor?.consentVersion) return "later";
  if (contributor.deviceToken) return "registered";

  let result;
  try {
    result = await api.POST("/api/v1/contributors", {
      body: {
        languageCode: contributor.language,
        consent: { accepted: true, method: "bouton", version: contributor.consentVersion },
      },
    });
  } catch {
    return "later";
  }
  if (result.data) {
    await db.contributor.update(contributor.id, { deviceToken: result.data.deviceToken });
    return "registered";
  }
  const status = result.response.status;
  return status === 429 || status >= 500 ? "later" : "refused";
}
