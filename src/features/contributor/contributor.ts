/**
 * The person on this phone. The session (API token, language, consent
 * version and date) lives in Dexie, the source of truth, and is copied to
 * localStorage so it can be read synchronously at start: no language screen
 * flashes while Dexie opens (SIM-04).
 */
import { useMemo, useSyncExternalStore } from "react";
import { appConfig } from "@/config/app";
import { audioFolderOf, type Language, type LanguageId } from "@/config/languages";
import { useLanguages } from "@/features/languages/languages";
import { api } from "@/lib/api/client";
import { db } from "@/lib/db/database";

const languageStorageKey = "kumakaan.language";
const sessionStorageKey = "kumakaan.session";
/** Last points received from the API, shown while there is no connection (CHA-05). */
export const pointsStorageKey = "kumakaan.points";
/** Last statistics received from the API, shown while there is no connection. */
export const statsStorageKey = "kumakaan.stats";
/** Fired in the same tab, where the browser sends no storage event. */
const sessionChangedEvent = "kumakaan:session-changed";

export type Session = {
  /** Missing while the first registration waits for a connection. */
  deviceToken?: string;
  language: LanguageId;
  consentVersion: string;
  consentedAt: string;
};

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(sessionChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(sessionChangedEvent, onChange);
  };
}

function notifySessionChanged(): void {
  window.dispatchEvent(new Event(sessionChangedEvent));
}

/** Code of the language kept on the phone, even when the API no longer offers it. */
export function readStoredLanguageId(): string | null {
  return localStorage.getItem(languageStorageKey);
}

/**
 * Chosen language. undefined while the page is rendered on the server and
 * during hydration (not known yet: never redirect on it), null when the
 * person has not chosen one or when the API confirmed it no longer offers
 * it (the session stays, only the language must be chosen again).
 */
export function useStoredLanguage(): Language | null | undefined {
  const id = useSyncExternalStore(subscribe, readStoredLanguageId, () => undefined);
  const { list, fresh } = useLanguages();
  return useMemo(() => {
    if (id === undefined || id === null) return id;
    const known = list.find((language) => language.id === id);
    if (known) return known;
    // Not in the list yet seen: keep going until the API says the language is gone.
    if (fresh) return null;
    return { id, label: id, spokenName: id, nameAudioUrl: "", audioFolder: audioFolderOf(id) };
  }, [id, list, fresh]);
}

/** True when the API confirmed it no longer offers the language kept on the phone. */
export function useLanguageGone(): boolean {
  const id = useSyncExternalStore(subscribe, readStoredLanguageId, () => null);
  const { list, fresh } = useLanguages();
  return fresh && id !== null && !list.some((language) => language.id === id);
}

export function storeLanguage(id: LanguageId): void {
  localStorage.setItem(languageStorageKey, id);
  notifySessionChanged();
}

/** The session copied to localStorage, read synchronously; null when there is none. */
export function readSession(): Session | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(sessionStorageKey) ?? "null");
    if (typeof value !== "object" || value === null) return null;
    const { deviceToken, language, consentVersion, consentedAt } = value as Record<string, unknown>;
    if (
      typeof consentVersion !== "string" ||
      typeof consentedAt !== "string" ||
      typeof language !== "string"
    ) {
      return null;
    }
    return {
      deviceToken: typeof deviceToken === "string" ? deviceToken : undefined,
      language,
      consentVersion,
      consentedAt,
    };
  } catch {
    return null;
  }
}

/** Copies the session of Dexie to localStorage (or removes the copy when there is no consent). */
async function mirrorSession(): Promise<void> {
  const contributor = await db.contributor.toCollection().first();
  if (contributor?.consentVersion && contributor.consentedAt) {
    const session: Session = {
      deviceToken: contributor.deviceToken,
      language: contributor.language,
      consentVersion: contributor.consentVersion,
      consentedAt: contributor.consentedAt,
    };
    localStorage.setItem(sessionStorageKey, JSON.stringify(session));
    localStorage.setItem(languageStorageKey, contributor.language);
  } else {
    localStorage.removeItem(sessionStorageKey);
  }
  notifySessionChanged();
}

/** Forgets the session on this phone: the person starts again from the language choice. */
export async function clearSession(): Promise<void> {
  await db.contributor.clear();
  localStorage.removeItem(sessionStorageKey);
  localStorage.removeItem(languageStorageKey);
  localStorage.removeItem(pointsStorageKey);
  localStorage.removeItem(statsStorageKey);
  notifySessionChanged();
}

/**
 * Where "Commencer" leads: the mission when a session exists (even after a
 * refresh), the consent when its text changed since, the language choice
 * only when the phone has no session.
 */
export async function nextRoute(): Promise<"/mission" | "/consentement" | "/langue"> {
  let session = readSession();
  if (!session) {
    // The copy is gone (browser cleaned it) but Dexie still has the session.
    await mirrorSession();
    session = readSession();
  }
  if (!session) return "/langue";
  return session.consentVersion === appConfig.consentVersion ? "/mission" : "/consentement";
}

/**
 * Switches the language without losing the session. The API is told right
 * away; without a connection it is told at the next start or return of the
 * connection.
 */
export async function changeLanguage(id: LanguageId): Promise<void> {
  const contributor = await db.contributor.toCollection().first();
  if (!contributor) {
    storeLanguage(id);
    return;
  }
  await db.contributor.update(contributor.id, { language: id, languageSynced: false });
  await mirrorSession();
  await syncLanguage();
}

async function syncLanguage(): Promise<void> {
  const contributor = await db.contributor.toCollection().first();
  if (!contributor?.deviceToken || contributor.languageSynced !== false) return;
  try {
    const { data } = await api.PATCH("/api/v1/me", { body: { languageCode: contributor.language } });
    if (data) await db.contributor.update(contributor.id, { languageSynced: true });
  } catch {
    // No connection: tried again later.
  }
}

/**
 * Asks the API whether it still knows this phone. Refused (token revoked or
 * unknown): the session is forgotten. No connection or any other problem:
 * the session is kept and the person goes on.
 */
export async function verifySession(): Promise<void> {
  const contributor = await db.contributor.toCollection().first();
  if (!contributor?.deviceToken) return;
  let result;
  try {
    result = await api.GET("/api/v1/me");
  } catch {
    return;
  }
  if (result.response.status === 401) {
    await clearSession();
    return;
  }
  if (result.data) {
    // Keeps the mode of the phone aligned with the account (for example after a reinstall).
    await db.contributor.update(contributor.id, {
      mode: result.data.mode,
      phoneMasked: result.data.phoneMasked ?? undefined,
      emailMasked: result.data.emailMasked ?? undefined,
    });
    await syncLanguage();
  }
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
  await mirrorSession();
  return registerContributor();
}

/**
 * Sends the spoken "yes" kept on the phone as proof of consent
 * (POST /me/consent-audio). Nothing to do without a recording or before the
 * phone is registered; without a connection it stays on the phone and is
 * sent at the next start or return of the connection. Never blocks the journey.
 */
let consentAudioSending = false;

export async function sendConsentAudio(): Promise<void> {
  if (consentAudioSending) return;
  consentAudioSending = true;
  try {
    await sendConsentAudioOnce();
  } finally {
    consentAudioSending = false;
  }
}

async function sendConsentAudioOnce(): Promise<void> {
  const contributor = await db.contributor.toCollection().first();
  const audio = contributor?.consentAudio;
  if (!contributor || !contributor.deviceToken || !audio) return;
  try {
    const fields = { file: audio as unknown as string };
    const { data } = await api.POST("/api/v1/me/consent-audio", {
      body: fields,
      bodySerializer: () => {
        const form = new FormData();
        form.append("file", audio, audio.type.startsWith("audio/webm") ? "consent.webm" : "consent.m4a");
        return form;
      },
    });
    if (data) await db.contributor.update(contributor.id, { consentAudio: undefined });
  } catch {
    // No connection: tried again later.
  }
}

/**
 * Registers the phone with the API once consent is given, and keeps the
 * token it returns. Does nothing when the phone already has its token, so
 * it is safe to call at every start and every return of the connection.
 */
export async function registerContributor(): Promise<RegistrationOutcome> {
  const contributor = await db.contributor.toCollection().first();
  if (!contributor?.consentVersion) return "later";
  if (contributor.deviceToken) {
    void sendConsentAudio();
    return "registered";
  }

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
    await mirrorSession();
    void sendConsentAudio();
    return "registered";
  }
  const status = result.response.status;
  return status === 429 || status >= 500 ? "later" : "refused";
}
