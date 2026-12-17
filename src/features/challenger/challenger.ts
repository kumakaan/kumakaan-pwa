/**
 * Challenger account (CHA-01 to CHA-07): asks for a code by phone number or
 * email, confirms it, and reads the points. Every failure is turned into a
 * problem the screen can say in plain words, never a raw code.
 */
import { liveQuery } from "dexie";
import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { VoiceKey } from "@/config/voice";
import { pointsStorageKey, registerContributor } from "@/features/contributor/contributor";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { db } from "@/lib/db/database";
import type { ProfileDraft } from "@/features/challenger/profile";

type Schemas = components["schemas"];

export type Points = Schemas["PointsOut"];

/** The person gives a phone number or an email, never both. */
export type Target = { phone: string } | { email: string };

/**
 * What went wrong, in terms of what the person can do next. retry: try again
 * as it is. new-code: ask for a new code. stop: nothing to retry here.
 */
export type Problem = {
  phrase: VoiceKey;
  action: "retry" | "new-code" | "stop";
  remainingAttempts?: number;
};

const offline: Problem = { phrase: "judge-offline", action: "retry" };
const failed: Problem = { phrase: "challenger-failed", action: "retry" };

/** Reads the error body of the API, which is not always JSON (a proxy may answer). */
function readError(error: unknown): { code?: string; remainingAttempts?: number } {
  const detail = (error as { error?: Schemas["ErrorDetail"] } | undefined)?.error;
  if (!detail || typeof detail !== "object") return {};
  const remaining = detail.details?.remainingAttempts;
  return {
    code: detail.code,
    remainingAttempts: typeof remaining === "number" ? remaining : undefined,
  };
}

function problemOf(status: number, error: unknown): Problem {
  const { code, remainingAttempts } = readError(error);
  if (status === 409) return { phrase: "challenger-already-linked", action: "stop" };
  if (status === 502) return { phrase: "challenger-send-failed", action: "retry" };
  if (status === 429) {
    return code === "trop_d_essais"
      ? { phrase: "challenger-too-many", action: "new-code" }
      : { phrase: "challenger-too-many-requests", action: "stop" };
  }
  if (status === 422) {
    if (code === "code_invalide") return { phrase: "challenger-code-wrong", action: "retry", remainingAttempts };
    if (code === "code_expire") return { phrase: "challenger-code-expired", action: "new-code" };
    return { phrase: "challenger-bad-contact", action: "retry" };
  }
  return failed;
}

export type CodeSent = { targetMasked: string; devCode?: string | null };

/** Asks for a code. The phone must be known by the API first, so the registration is replayed if needed. */
export async function requestCode(
  target: Target,
): Promise<{ ok: true; sent: CodeSent } | { ok: false; problem: Problem }> {
  if ((await registerContributor()) !== "registered") return { ok: false, problem: offline };
  let result;
  try {
    result = await api.POST("/api/v1/me/challenger/code", { body: target });
  } catch {
    return { ok: false, problem: offline };
  }
  if (result.data) return { ok: true, sent: result.data };
  return { ok: false, problem: problemOf(result.response.status, result.error) };
}

/** Confirms the code and keeps the Challenger mode on the phone. */
export async function confirmCode(
  target: Target,
  code: string,
): Promise<
  | {
      ok: true;
      joinedExistingAccount: boolean;
      profileComplete: boolean;
      /** What the account already knows, to pre-fill the profile step. */
      known: ProfileDraft;
    }
  | { ok: false; problem: Problem }
> {
  let result;
  try {
    result = await api.POST("/api/v1/me/challenger/confirm", { body: { ...target, code } });
  } catch {
    return { ok: false, problem: offline };
  }
  if (!result.data) return { ok: false, problem: problemOf(result.response.status, result.error) };
  const contributor = await db.contributor.toCollection().first();
  if (contributor) {
    await db.contributor.update(contributor.id, {
      mode: "challenger",
      phoneMasked: result.data.contributor.phoneMasked ?? undefined,
      emailMasked: result.data.contributor.emailMasked ?? undefined,
    });
  }
  const { contributor: account } = result.data;
  return {
    ok: true,
    joinedExistingAccount: result.data.joinedExistingAccount,
    profileComplete: result.data.profileComplete,
    known: {
      name: account.name ?? "",
      ageRange: account.ageRange ?? "",
      gender: account.gender ?? "",
      region: account.region ?? "",
    },
  };
}

/** The mode kept on the phone: where the screen starts. */
export async function readStoredMode(): Promise<"simple" | "challenger"> {
  const contributor = await db.contributor.toCollection().first();
  return contributor?.mode ?? "simple";
}

const pointsChangedEvent = "kumakaan:points-changed";

function subscribePoints(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(pointsChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(pointsChangedEvent, onChange);
  };
}

function parsePoints(raw: string | null): Points | null {
  try {
    const value = JSON.parse(raw ?? "null") as Record<string, unknown> | null;
    if (!value) return null;
    const { confirmedPoints, pendingPoints, streakDays, streakBonusPoints, contributedToday } = value;
    if (
      typeof confirmedPoints !== "number" ||
      typeof pendingPoints !== "number" ||
      typeof streakDays !== "number" ||
      typeof streakBonusPoints !== "number"
    ) {
      return null;
    }
    return {
      confirmedPoints,
      pendingPoints,
      streakDays,
      streakBonusPoints,
      contributedToday: contributedToday === true,
    };
  } catch {
    return null;
  }
}

/**
 * Asks the API for the points and keeps them on the phone. fresh is false
 * when the API could not be reached: the screen then shows the last value.
 */
async function refreshPoints(): Promise<boolean> {
  if ((await registerContributor()) !== "registered") return false;
  try {
    const { data } = await api.GET("/api/v1/me/points");
    if (!data) return false;
    localStorage.setItem(pointsStorageKey, JSON.stringify(data));
    window.dispatchEvent(new Event(pointsChangedEvent));
    return true;
  } catch {
    return false;
  }
}

/**
 * Points of the phone. The last value known is read at once from the phone
 * (null when there is none), then replaced by the answer of the API.
 */
export function usePoints(): {
  points: Points | null;
  status: "loading" | "fresh" | "stale";
  reload: () => void;
} {
  const raw = useSyncExternalStore(
    subscribePoints,
    () => localStorage.getItem(pointsStorageKey),
    () => null,
  );
  const points = useMemo(() => parsePoints(raw), [raw]);
  const [status, setStatus] = useState<"loading" | "fresh" | "stale">("loading");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void refreshPoints().then((fresh) => {
      if (!cancelled) setStatus(fresh ? "fresh" : "stale");
    });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  return {
    points,
    status,
    reload: () => {
      setStatus("loading");
      setReloadKey((key) => key + 1);
    },
  };
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

/** French sentence for a wrong code: how many tries are left. */
export function attemptsSentence(remainingAttempts: number): string {
  return remainingAttempts > 0
    ? `Il vous reste ${plural(remainingAttempts, "essai")}.`
    : "Vous n'avez plus d'essai.";
}

export type ChallengerProfile = {
  /** "loading" until the phone has answered (a few milliseconds). */
  mode: "loading" | "simple" | "challenger";
  /** Contact kept on the phone, already hidden in part (620 ** ** 12). */
  contact: string | null;
};

const unknownProfile: ChallengerProfile = { mode: "loading", contact: null };

// Last profile read on the phone. The menu, on every screen, keeps it up to date while a page is hidden.
let lastProfile = unknownProfile;

/** Gives the last profile known at once, then every change; returns how to stop. */
function watchProfile(onChange: (profile: ChallengerProfile) => void): () => void {
  onChange(lastProfile);
  const subscription = liveQuery(() => db.contributor.toCollection().first()).subscribe({
    next: (row) => {
      lastProfile = {
        mode: row?.mode ?? "simple",
        contact: row?.phoneMasked ?? row?.emailMasked ?? null,
      };
      onChange(lastProfile);
    },
  });
  return () => subscription.unsubscribe();
}

/** Mode and masked contact of the person, kept up to date as they change. */
export function useChallengerProfile(): ChallengerProfile {
  const [profile, setProfile] = useState(unknownProfile);
  // Next.js keeps the state of a page that was left but stops its updates. "simple" sends the person to the
  // sign-in screen: it is forgotten on leaving, because an account may exist by the next visit. The last value
  // known is put back before the screen is painted, so nothing flickers.
  useLayoutEffect(() => {
    const stop = watchProfile(setProfile);
    return () => {
      stop();
      setProfile((left) => (left.mode === "simple" ? unknownProfile : left));
    };
  }, []);
  return profile;
}
