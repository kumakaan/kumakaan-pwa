/**
 * Region of the Challenger (D56), asked once when the account is created.
 * The list comes from the API (profile options), never written here, and the
 * choice is saved with PATCH /me. The step can always be skipped.
 */
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type RegionChoice = { code: string; label: string };

/** The regions offered by the API, or null when they cannot be read (no connection). */
export async function loadRegions(): Promise<RegionChoice[] | null> {
  try {
    const { data } = await api.GET("/api/v1/profile-options");
    if (!data || data.regions.length === 0) return null;
    return data.regions.map(({ code, label }) => ({ code, label }));
  } catch {
    return null;
  }
}

/** The region already known by the API for this account (for example a returning person), or null. */
export async function readSavedRegion(): Promise<string | null> {
  try {
    const { data } = await api.GET("/api/v1/me");
    return data?.region ?? null;
  } catch {
    return null;
  }
}

/** Saves the region. False when the API could not take it: the person can try again or skip. */
export async function saveRegion(code: string): Promise<boolean> {
  try {
    const { data } = await api.PATCH("/api/v1/me", {
      body: { region: code as components["schemas"]["Region"] },
    });
    return data !== undefined;
  } catch {
    return false;
  }
}
