/**
 * Missions of the person: a batch downloaded from the API and kept in
 * Dexie so the app works without a connection (MOB-01). Without any mission
 * from the API the person gets an empty screen with a way forward.
 */
import { liveQuery } from "dexie";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { appConfig } from "@/config/app";
import type { Language, LanguageId } from "@/config/languages";
import type { VoiceChannel } from "@/features/voice/use-screen-voice";
import type { VoiceResult } from "@/lib/voice/speak";
import { api, apiFileUrl } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { db, type PromptRow } from "@/lib/db/database";
import { findAround } from "@/features/navigation/find-around";
import { batchRequestLimit } from "@/features/navigation/request-limit";

export type Mission = {
  id: string;
  /** Type of the mission, for its tile in the list. */
  kind: PromptRow["kind"];
  imageUrl?: string;
  /** What the picture shows, for screen readers. */
  imageAlt: string;
  /** Spoken instruction in the chosen language, when the API has one. */
  audioUrl?: string;
  /** French instruction, shown on screen. */
  instruction: string;
  /** Text to read or repeat, shown large; missing when the mission is a picture or only a spoken instruction. */
  text?: string;
};

/**
 * Says the instruction of a mission: one sound only, never two. Its own audio when it has one, otherwise the
 * voice guide of the language ("press the microphone and speak"); without either, nothing is said.
 */
export function sayMission(mission: Mission, language: Language, channel: VoiceChannel): Promise<VoiceResult> {
  return mission.audioUrl ? channel.playAudioUrl(mission.audioUrl) : channel.speak("mission-instruction", language);
}

export type MissionsState = {
  status: "loading" | "ready" | "empty";
  /** The mission to record now, when status is "ready". */
  mission: Mission | null;
  /** Every mission of the visit, in a fixed order: those to record and those recorded during the visit. */
  missions: Mission[];
  /** Missions recorded during the visit: they stay in the list with a check until the screen is left. */
  done: ReadonlySet<string>;
  /** Leaves the mission just recorded for the next one to record, and fetches a new batch after the last one. */
  next: () => void;
  /** Shows the next (1) or previous (-1) mission to record, going round; nothing is recorded or marked. */
  step: (direction: 1 | -1) => void;
  /** Shows a mission of the list, when it is still to record. */
  open: (id: string) => void;
  /** Starts again from the missions still to record, for example to redo a refused one. */
  reload: () => void;
};

const describeInstruction = "Regardez l'image et parlez.";
const repeatInstruction = "Écoutez, puis répétez.";
const genericInstruction = "Écoutez la consigne et parlez.";
const answerInstruction = "Écoutez la question et répondez.";
const freeSpeechInstruction = "Parlez librement.";
// Without audio there is nothing to listen to: the text is on the screen.
const silentRepeatInstruction = "Dites cette phrase.";
const silentAnswerInstruction = "Répondez à cette question.";
const silentGenericInstruction = "Appuyez sur le micro et parlez.";
const genericImageAlt = "Image de la mission";

/** Missions downloaded at the same time once the first one is ready. */
const parallelDownloads = 3;

async function fetchBlob(path: string, signal: AbortSignal): Promise<Blob> {
  const response = await fetch(apiFileUrl(path), { signal });
  if (!response.ok) throw new Error(`Download failed: ${path}`);
  return response.blob();
}

/** Missions already done on this phone: every kept voice, except those whose mission the API freed again. */
async function doneMissionIds(): Promise<Set<string>> {
  const rows = await db.recording.toArray();
  return new Set(rows.filter((row) => !row.missionFreed).map((row) => row.promptId));
}

/** Voices of the phone already sent (or refused as already done). */
async function sentRecordingIds(): Promise<Set<string>> {
  const rows = await db.recording.toArray();
  return new Set(rows.filter((row) => row.uploadStatus === "sent" || row.missionAlreadyDone).map((row) => row.id));
}

/**
 * The API offers a mission again only when the person's voice for it was rejected or removed. A voice already
 * sent for such a mission then stops blocking it on the phone. Voices not sent yet when the API was asked
 * (`sentBefore`: those already sent) keep blocking it.
 */
async function freeMissionsOfferedAgain(offered: string[], sentBefore: Set<string>): Promise<void> {
  if (offered.length === 0) return;
  const ids = new Set(offered);
  await db.transaction("rw", db.recording, async () => {
    const rows = await db.recording.filter((row) => ids.has(row.promptId)).toArray();
    // Only when every voice of this mission on the phone was already sent.
    const blocking = new Set(rows.filter((row) => !sentBefore.has(row.id)).map((row) => row.promptId));
    for (const row of rows) {
      if (!blocking.has(row.promptId) && !row.missionFreed) await db.recording.update(row.id, { missionFreed: true });
    }
  });
}

/**
 * Downloads the files of a mission and keeps it in Dexie, only once complete. `urgent`: somebody waits for it,
 * its two files come together. False when it could not be downloaded: it is offered again later by the API.
 */
async function downloadMission(
  task: components["schemas"]["TaskOut"],
  language: LanguageId,
  urgent: boolean,
  signal: AbortSignal,
): Promise<boolean> {
  const fetchAudio = () => (task.audioUrl ? fetchBlob(task.audioUrl, signal) : undefined);
  const fetchImage = () => (task.imageUrl ? fetchBlob(task.imageUrl, signal) : undefined);
  try {
    const [audio, image] = urgent
      ? await Promise.all([fetchAudio(), fetchImage()])
      : [await fetchAudio(), await fetchImage()];
    await db.prompt.put({
      id: task.id,
      language,
      kind: task.kind,
      wordFr: task.wordFr,
      sentenceFr: task.sentenceFr,
      textNative: task.textNative,
      textFr: task.textFr,
      audio,
      image,
    });
    return true;
  } catch {
    return false;
  }
}

/** Asks for the next batch, downloads a first mission alone so it shows early, then the others a few at a time. */
async function fetchBatch(language: LanguageId, signal: AbortSignal): Promise<void> {
  try {
    const sentBefore = await sentRecordingIds();
    // The missions still on the phone (skipped ones too) may come back first: room is left for new ones.
    const onPhone = await db.prompt.where("language").equals(language).count();
    const limit = batchRequestLimit(onPhone, appConfig.batchSize, appConfig.batchRequestMax);
    const { data } = await api.GET("/api/v1/tasks", {
      params: { query: { languageCode: language, limit } },
      signal,
    });
    if (!data) return;
    await freeMissionsOfferedAgain(data.map((task) => task.id), sentBefore);
    // A mission kept with nothing to show or hear (saved before its text was sent) is downloaded again.
    const complete = await db.prompt.filter((row) => Boolean(row.audio || row.image || textOf(row, false))).primaryKeys();
    const known = new Set([...complete, ...(await doneMissionIds())]);
    const queue = data.filter((task) => !known.has(task.id));
    const downloadNext = async (urgent: boolean) => {
      const task = signal.aborted ? undefined : queue.shift();
      return task !== undefined && downloadMission(task, language, urgent, signal);
    };
    while (queue.length > 0 && !signal.aborted) {
      if (await downloadNext(true)) break;
    }
    await Promise.all(
      Array.from({ length: parallelDownloads }, async () => {
        while (queue.length > 0 && !signal.aborted) await downloadNext(false);
      }),
    );
  } catch {
    // No connection: the missions already on the phone are used.
  }
}

// The batch on its way, if any. It goes on when the screen is left, for use without a connection.
let batch: { language: LanguageId; controller: AbortController; finished: Promise<void> } | null = null;

/**
 * Downloads the next batch into Dexie, or joins the download already running for this language. A download for
 * another language is stopped: the language on screen goes first. Resolves quietly when the API cannot be reached.
 */
function downloadBatch(language: LanguageId): Promise<void> {
  if (batch?.language === language) return batch.finished;
  batch?.controller.abort();
  const controller = new AbortController();
  const finished = fetchBatch(language, controller.signal).finally(() => {
    if (batch?.controller === controller) batch = null;
  });
  batch = { language, controller, finished };
  return finished;
}

function instructionOf(kind: PromptRow["kind"], hasAudio: boolean): string {
  if (kind === "decrire_image") return describeInstruction;
  if (kind === "ecouter_repeter") return hasAudio ? repeatInstruction : silentRepeatInstruction;
  if (kind === "repondre_question") return hasAudio ? answerInstruction : silentAnswerInstruction;
  if (kind === "parole_libre") return freeSpeechInstruction;
  return hasAudio ? genericInstruction : silentGenericInstruction;
}

/**
 * Text of a mission. For a picture to describe, the French word and sentence
 * are the hidden answer: they are never shown. Without audio, the text to say
 * is shown even when it has no French sentence.
 */
function textOf(
  row: Pick<PromptRow, "kind" | "sentenceFr" | "wordFr" | "textNative" | "textFr">,
  hasAudio: boolean,
): string | undefined {
  if (row.kind !== "ecouter_repeter" && row.kind !== "repondre_question" && row.kind !== "parole_libre") return undefined;
  const text = row.sentenceFr ?? row.wordFr ?? undefined;
  return hasAudio ? text : text || row.textNative?.trim() || row.textFr?.trim() || undefined;
}

/** A mission as the API sends it with a voice to judge: files are read from their urls, not from the phone. */
export function missionFromTask(task: {
  id: string;
  kind: PromptRow["kind"];
  wordFr?: string | null;
  sentenceFr?: string | null;
  textNative?: string | null;
  textFr?: string | null;
  audioUrl?: string | null;
  imageUrl?: string | null;
}): Mission {
  return {
    id: task.id,
    kind: task.kind,
    imageUrl: task.imageUrl ? apiFileUrl(task.imageUrl) : undefined,
    imageAlt: genericImageAlt,
    audioUrl: task.audioUrl ? apiFileUrl(task.audioUrl) : undefined,
    instruction: instructionOf(task.kind, Boolean(task.audioUrl)),
    text: textOf(task, Boolean(task.audioUrl)),
  };
}

/** Missions on the phone not recorded yet. */
async function loadLocalMissions(language: LanguageId): Promise<PromptRow[]> {
  const recorded = await doneMissionIds();
  const rows = await db.prompt.where("language").equals(language).toArray();
  return rows.filter((row) => !recorded.has(row.id));
}

/** A mission of the phone. Object urls created are added to `urls` so the caller can release them. */
function missionFromRow(row: PromptRow, urls: string[]): Mission {
  const imageUrl = row.image ? URL.createObjectURL(row.image) : undefined;
  const audioUrl = row.audio ? URL.createObjectURL(row.audio) : undefined;
  urls.push(...[imageUrl, audioUrl].filter((url) => url !== undefined));
  return {
    id: row.id,
    kind: row.kind,
    imageUrl,
    imageAlt: genericImageAlt,
    audioUrl,
    instruction: instructionOf(row.kind, Boolean(row.audio)),
    text: textOf(row, Boolean(row.audio)),
  };
}

/**
 * Missions offered since the last load, in a fixed order: new ones are only added at the end. `done`: ids of
 * the missions recorded during the visit, kept in the list with a check.
 */
type MissionList = { missions: Mission[]; index: number; done: string[] };

export function useMissions(language: Language | null | undefined): MissionsState {
  // null until a first mission is ready, or until the phone and the API have none.
  const [list, setList] = useState<MissionList | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const languageId = language?.id;
  const mission = list?.missions[list.index] ?? null;
  const missionId = mission?.id;
  const latestList = useRef(list);
  // Mission on screen by language, shown again first when the person comes back.
  const lastShown = useRef(new Map<LanguageId, string>());

  useLayoutEffect(() => {
    latestList.current = list;
  }, [list]);

  useLayoutEffect(() => {
    if (languageId && missionId) lastShown.current.set(languageId, missionId);
  }, [languageId, missionId]);

  // Next.js keeps the state of a page that was left: the list goes with its object urls, and is read again
  // from the phone on the next visit.
  useLayoutEffect(() => {
    if (!languageId) return;
    let cancelled = false;
    const urls: string[] = [];
    const listed = new Set<string>();
    const resumeId = lastShown.current.get(languageId);

    /** Adds the missions of the phone that are not in the list yet. The one on screen does not change. */
    async function addNewMissions(language: LanguageId): Promise<void> {
      const rows = await loadLocalMissions(language);
      if (cancelled) return;
      const added = rows
        .filter((row) => !listed.has(row.id))
        .sort((a, b) => Number(b.id === resumeId) - Number(a.id === resumeId))
        .map((row) => missionFromRow(row, urls));
      if (added.length === 0) return;
      added.forEach((item) => listed.add(item.id));
      setList((shown) => ({
        missions: [...(shown?.missions ?? []), ...added],
        index: shown?.index ?? 0,
        done: shown?.done ?? [],
      }));
    }

    // Runs each time a mission is kept on the phone.
    const subscription = liveQuery(() => db.prompt.where("language").equals(languageId).primaryKeys()).subscribe({
      next: () => void addNewMissions(languageId),
    });
    void (async () => {
      await addNewMissions(languageId);
      if (cancelled || listed.size >= appConfig.batchSize / 2) return;
      const joined = batch?.language === languageId;
      await downloadBatch(languageId);
      await addNewMissions(languageId);
      // The download joined had nothing left to offer: ask for a new batch.
      if (joined && !cancelled && listed.size === 0) {
        await downloadBatch(languageId);
        await addNewMissions(languageId);
      }
      if (!cancelled) setList((shown) => shown ?? { missions: [], index: 0, done: [] });
    })();
    return () => {
      cancelled = true;
      subscription.unsubscribe();
      urls.forEach((url) => URL.revokeObjectURL(url));
      setList(null);
    };
  }, [languageId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const next = useCallback(() => {
    void (async () => {
      const recorded = await doneMissionIds();
      const now = latestList.current;
      const done = now?.missions[now.index];
      // Screen left and opened again meanwhile: the new list starts without the mission just done.
      if (!now || !done || !recorded.has(done.id)) return;
      // Skip any mission recorded meanwhile (another tab, a late kept voice): a mission is offered once. Missions
      // skipped before this one come back after the last one.
      const following = findAround(now.missions.length, now.index, 1, (index) => !recorded.has(now.missions[index].id));
      if (following === -1) {
        reload();
        return;
      }
      // Back to the start: every mission of the phone was seen, new ones are asked for (added at the end).
      if (following <= now.index && languageId) void downloadBatch(languageId);
      setList((shown) => shown && { ...shown, index: following, done: [...shown.done, done.id] });
    })();
  }, [reload, languageId]);

  const step = useCallback((direction: 1 | -1) => {
    const now = latestList.current;
    if (direction === 1 && now && languageId) {
      const target = findAround(now.missions.length, now.index, 1, (index) => !now.done.includes(now.missions[index].id));
      // A whole round of "next": every mission of the phone was seen, new ones are asked for (added at the end).
      if (target !== -1 && target <= now.index) void downloadBatch(languageId);
    }
    setList((shown) => {
      if (!shown) return shown;
      const target = findAround(
        shown.missions.length,
        shown.index,
        direction,
        (index) => !shown.done.includes(shown.missions[index].id),
      );
      return target === -1 ? shown : { ...shown, index: target };
    });
  }, [languageId]);

  const open = useCallback((id: string) => {
    setList((shown) => {
      const index = shown?.missions.findIndex((item) => item.id === id) ?? -1;
      if (!shown || index === -1 || shown.done.includes(id)) return shown;
      return { ...shown, index };
    });
  }, []);

  const done = useMemo(() => new Set(list?.done), [list?.done]);

  return {
    status: !list ? "loading" : mission ? "ready" : "empty",
    mission,
    missions: list?.missions ?? noMissions,
    done,
    next,
    step,
    open,
    reload,
  };
}

const noMissions: Mission[] = [];
