/**
 * Profile of the Challenger account: name, age range, gender and region, all
 * asked once after the code is confirmed. The choices come from the API
 * (profile options), never written here.
 */
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type ProfileChoice = { code: string; label: string };

export type ProfileOptions = {
  ageRanges: ProfileChoice[];
  genders: ProfileChoice[];
  regions: ProfileChoice[];
};

/** What the person filled in so far. Empty string means not chosen yet. */
export type ProfileDraft = { name: string; ageRange: string; gender: string; region: string };

export const emptyDraft: ProfileDraft = { name: "", ageRange: "", gender: "", region: "" };

function choices(options: Schemas["Option"][]): ProfileChoice[] {
  return options.map(({ code, label }) => ({ code, label }));
}

/** The choices of the API, or null when they could not be loaded (no connection). */
export async function loadProfileOptions(): Promise<ProfileOptions | null> {
  try {
    const { data } = await api.GET("/api/v1/profile-options");
    if (!data) return null;
    return {
      ageRanges: choices(data.ageRanges),
      genders: choices(data.genders),
      regions: choices(data.regions),
    };
  } catch {
    return null;
  }
}

/** The account as the API knows it: what to pre-fill, and whether the profile is already complete. */
export async function readProfile(): Promise<{ draft: ProfileDraft; complete: boolean } | null> {
  try {
    const { data } = await api.GET("/api/v1/me");
    if (!data) return null;
    return {
      draft: {
        name: data.name ?? "",
        ageRange: data.ageRange ?? "",
        gender: data.gender ?? "",
        region: data.region ?? "",
      },
      complete: data.profileComplete,
    };
  } catch {
    return null;
  }
}

/** Why the profile was not saved, in terms of what the person can do. */
export type SaveFailure = "offline" | "invalid" | "failed";

/** Saves the whole profile (PUT /me/profile). */
export async function saveProfile(draft: ProfileDraft): Promise<{ ok: true } | { ok: false; failure: SaveFailure }> {
  let result;
  try {
    result = await api.PUT("/api/v1/me/profile", {
      body: {
        name: draft.name.trim(),
        ageRange: draft.ageRange as Schemas["AgeRange"],
        gender: draft.gender as Schemas["Gender"],
        region: draft.region as Schemas["Region"],
      },
    });
  } catch {
    return { ok: false, failure: "offline" };
  }
  if (result.data) return { ok: true };
  return { ok: false, failure: result.response.status === 422 ? "invalid" : "failed" };
}
