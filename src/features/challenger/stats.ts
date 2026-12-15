/**
 * Statistics of the person (GET /me/stats): voices sent, validated, waiting,
 * time spoken and voices listened to. The last answer is kept on the phone and
 * shown while there is no connection.
 */
import { useEffect, useState } from "react";
import { registerContributor, statsStorageKey } from "@/features/contributor/contributor";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type Stats = components["schemas"]["ContributorStatsOut"];

function readKept(): Stats | null {
  try {
    const value = JSON.parse(localStorage.getItem(statsStorageKey) ?? "null") as Record<string, unknown> | null;
    if (!value) return null;
    const { recordings, recordingsValidated, recordingsPending, minutesRecorded, validationsGiven } = value;
    if (
      typeof recordings !== "number" ||
      typeof recordingsValidated !== "number" ||
      typeof recordingsPending !== "number" ||
      typeof minutesRecorded !== "number" ||
      typeof validationsGiven !== "number"
    ) {
      return null;
    }
    return { recordings, recordingsValidated, recordingsPending, minutesRecorded, validationsGiven };
  } catch {
    return null;
  }
}

/** Statistics of the person: the last ones known at once (null when none), then the answer of the API. */
export function useStats(): Stats | null {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    let cancelled = false;
    // Read after mount: the server render has no phone storage.
    queueMicrotask(() => {
      if (!cancelled) setStats((current) => current ?? readKept());
    });
    void (async () => {
      if ((await registerContributor()) !== "registered") return;
      try {
        const { data } = await api.GET("/api/v1/me/stats");
        if (!data) return;
        localStorage.setItem(statsStorageKey, JSON.stringify(data));
        if (!cancelled) setStats(data);
      } catch {
        // No connection: the last statistics stay.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return stats;
}

/** "45 s", "3 min" or "1 h 05": the time spoken, readable at a glance. */
export function spokenTimeLabel(minutes: number): string {
  const seconds = Math.round(minutes * 60);
  if (seconds < 60) return `${seconds} s`;
  const wholeMinutes = Math.round(seconds / 60);
  if (wholeMinutes < 60) return `${wholeMinutes} min`;
  return `${Math.floor(wholeMinutes / 60)} h ${String(wholeMinutes % 60).padStart(2, "0")}`;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

/** French sentence read by the browser voice (the numbers change, so there is no audio file). */
export function statsSentence(stats: Stats): string {
  if (stats.recordings === 0 && stats.validationsGiven === 0) return "";
  const parts = [`Vous avez envoyé ${plural(stats.recordings, "voix")}.`];
  if (stats.recordingsValidated > 0) parts.push(`Validées : ${stats.recordingsValidated}.`);
  if (stats.validationsGiven > 0) parts.push(`Vous avez écouté ${plural(stats.validationsGiven, "voix")} des autres.`);
  return parts.join(" ");
}
