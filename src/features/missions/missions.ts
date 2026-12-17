/**
 * Missions of the person: a batch downloaded from the API and kept in
 * Dexie so the app works without a connection (MOB-01). Without any mission
 * from the API the person gets an empty screen with a way forward.
 */
import { useCallback, useEffect, useState } from "react";
import { appConfig } from "@/config/app";
import type { Language, LanguageId } from "@/config/languages";
import type { VoiceChannel } from "@/features/voice/use-screen-voice";
import type { VoiceResult } from "@/lib/voice/speak";
import { api, apiFileUrl } from "@/lib/api/client";
import { db, type PromptRow } from "@/lib/db/database";

export type Mission = {
  id: string;
  imageUrl?: string;
  /** What the picture shows, for screen readers. */
  imageAlt: string;
  /** Spoken instruction in the chosen language, when the API has one. */
  audioUrl?: string;
  /** French instruction, read aloud when there is no audio. */
  instruction: string;
  /** Text to read or repeat, shown large; missing when the mission is a picture or only a spoken instruction. */
  text?: string;
};

/** Says the instruction of a mission: its audio, or the French instruction and text when there is none. */
export async function sayMission(mission: Mission, channel: VoiceChannel): Promise<VoiceResult> {
  const result = mission.audioUrl ? await channel.playAudioUrl(mission.audioUrl) : "failed";
  if (result !== "failed") return result;
  // "cancelled" is passed on: a chain waiting on the mission voice must stop there.
  return channel.speakText([mission.instruction, mission.text].filter(Boolean).join(" "));
}

export type MissionsState = {
  status: "loading" | "ready" | "empty";
  /** The mission to record now, when status is "ready". */
  mission: Mission | null;
  /** Goes to the next mission, and fetches a new batch after the last one. */
  next: () => void;
  /** Starts again from the missions still to record, for example to redo a refused one. */
  reload: () => void;
};

const describeInstruction = "Regardez l'image et parlez.";
const repeatInstruction = "Écoutez, puis répétez.";
const genericInstruction = "Écoutez la consigne et parlez.";
const answerInstruction = "Écoutez la question et répondez.";
const freeSpeechInstruction = "Parlez librement.";
const genericImageAlt = "Image de la mission";

async function fetchBlob(path: string): Promise<Blob> {
  const response = await fetch(apiFileUrl(path));
  if (!response.ok) throw new Error(`Download failed: ${path}`);
  return response.blob();
}

/** Missions already done on this phone: every kept voice, except those whose mission the API freed again. */
async function doneMissionIds(): Promise<Set<string>> {
  const rows = await db.recording.toArray();
  return new Set(rows.filter((row) => !row.missionFreed).map((row) => row.promptId));
}

/**
 * The API offers a mission again only when the person's voice for it was rejected or removed. A voice already
 * sent for such a mission then stops blocking it on the phone. Voices not sent yet keep blocking it.
 */
async function freeMissionsOfferedAgain(offered: string[]): Promise<void> {
  if (offered.length === 0) return;
  const ids = new Set(offered);
  await db.transaction("rw", db.recording, async () => {
    const rows = await db.recording.filter((row) => ids.has(row.promptId)).toArray();
    // Only when every voice of this mission on the phone was already sent (or refused as already done).
    const blocking = new Set(
      rows.filter((row) => row.uploadStatus !== "sent" && !row.missionAlreadyDone).map((row) => row.promptId),
    );
    for (const row of rows) {
      if (!blocking.has(row.promptId) && !row.missionFreed) await db.recording.update(row.id, { missionFreed: true });
    }
  });
}

/** Downloads the next batch and keeps it in Dexie. Resolves quietly when the API cannot be reached. */
async function downloadBatch(language: LanguageId): Promise<void> {
  try {
    const { data } = await api.GET("/api/v1/tasks", {
      params: { query: { languageCode: language, limit: appConfig.missionBatchSize } },
    });
    if (!data) return;
    await freeMissionsOfferedAgain(data.map((task) => task.id));
    const known = new Set([...(await db.prompt.toCollection().primaryKeys()), ...(await doneMissionIds())]);
    for (const task of data.filter((item) => !known.has(item.id))) {
      await db.prompt.put({
        id: task.id,
        language,
        kind: task.kind,
        wordFr: task.wordFr,
        sentenceFr: task.sentenceFr,
        audio: task.audioUrl ? await fetchBlob(task.audioUrl) : undefined,
        image: task.imageUrl ? await fetchBlob(task.imageUrl) : undefined,
      });
    }
  } catch {
    // No connection: the missions already on the phone are used.
  }
}

function instructionOf(kind: PromptRow["kind"]): string {
  if (kind === "decrire_image") return describeInstruction;
  if (kind === "ecouter_repeter") return repeatInstruction;
  if (kind === "repondre_question") return answerInstruction;
  if (kind === "parole_libre") return freeSpeechInstruction;
  return genericInstruction;
}

/**
 * Text of a mission. For a picture to describe, the French word and sentence
 * are the hidden answer: they are never shown.
 */
function textOf(row: Pick<PromptRow, "kind" | "sentenceFr" | "wordFr">): string | undefined {
  if (row.kind !== "ecouter_repeter" && row.kind !== "repondre_question" && row.kind !== "parole_libre") return undefined;
  return row.sentenceFr ?? row.wordFr ?? undefined;
}

/** A mission as the API sends it with a voice to judge: files are read from their urls, not from the phone. */
export function missionFromTask(task: {
  id: string;
  kind: PromptRow["kind"];
  wordFr?: string | null;
  sentenceFr?: string | null;
  audioUrl?: string | null;
  imageUrl?: string | null;
}): Mission {
  return {
    id: task.id,
    imageUrl: task.imageUrl ? apiFileUrl(task.imageUrl) : undefined,
    imageAlt: genericImageAlt,
    audioUrl: task.audioUrl ? apiFileUrl(task.audioUrl) : undefined,
    instruction: instructionOf(task.kind),
    text: textOf(task),
  };
}

/** Missions on the phone not recorded yet. Object urls created are added to `urls` so the caller can release them. */
async function loadLocalMissions(language: LanguageId, urls: string[]): Promise<Mission[]> {
  const recorded = await doneMissionIds();
  const rows = (await db.prompt.where("language").equals(language).toArray()).filter(
    (row) => !recorded.has(row.id),
  );
  return rows.map((row) => {
    const imageUrl = row.image ? URL.createObjectURL(row.image) : undefined;
    const audioUrl = row.audio ? URL.createObjectURL(row.audio) : undefined;
    urls.push(...[imageUrl, audioUrl].filter((url) => url !== undefined));
    return {
      id: row.id,
      imageUrl,
      imageAlt: genericImageAlt,
      audioUrl,
      instruction: instructionOf(row.kind),
      text: textOf(row),
    };
  });
}

export function useMissions(language: Language | null | undefined): MissionsState {
  const [missions, setMissions] = useState<Mission[] | null>(null);
  const [index, setIndex] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const languageId = language?.id;

  useEffect(() => {
    if (!languageId) return;
    let cancelled = false;
    const urls: string[] = [];
    void (async () => {
      let local = await loadLocalMissions(languageId, urls);
      if (local.length === 0) {
        await downloadBatch(languageId);
        local = await loadLocalMissions(languageId, urls);
      } else if (local.length < appConfig.missionBatchSize / 2) {
        // The next reload picks the new missions up.
        void downloadBatch(languageId);
      }
      if (!cancelled) setMissions(local);
    })();
    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [languageId, reloadKey]);

  const reload = useCallback(() => {
    setMissions(null);
    setIndex(0);
    setReloadKey((key) => key + 1);
  }, []);

  const next = useCallback(() => {
    void (async () => {
      if (!missions) return;
      // Skip any mission recorded meanwhile (another tab, a late kept voice): a mission is offered once.
      const recorded = await doneMissionIds();
      let following = index + 1;
      while (following < missions.length && recorded.has(missions[following].id)) following += 1;
      if (following < missions.length) setIndex(following);
      else reload();
    })();
  }, [missions, index, reload]);

  if (!missions) return { status: "loading", mission: null, next, reload };
  const mission = missions[index] ?? null;
  return { status: mission ? "ready" : "empty", mission, next, reload };
}
