/**
 * Voices of other people to listen to and judge (SIM-09): the list comes from
 * the API in the language of the person, the audio of each voice is downloaded
 * on its own (the next one ahead of time), and a verdict is written on the phone before it is sent.
 */
import { registerContributor } from "@/features/contributor/contributor";
import { missionFromTask, type Mission } from "@/features/missions/missions";
import { isAccountRequired, sendPendingVotes } from "@/features/sync/send-votes";
import { api, apiFileUrl } from "@/lib/api/client";
import { db } from "@/lib/db/database";

export type VoiceToJudge = {
  id: string;
  audioUrl: string;
  /** The mission this voice answered, when the API knows it. */
  mission: Mission | null;
};

/** "offline": the API could not be reached (or does not know the phone), try again later. */
export type VoiceList =
  | { status: "ready"; voices: VoiceToJudge[] }
  | { status: "offline" }
  /** The API wants a Challenger account (403 compte_requis). */
  | { status: "account-required" };

/**
 * Voices to judge, without those already judged on this phone and not yet known by the API. `limit`: how many to
 * ask for (the API sends 10 without it).
 */
export async function loadVoicesToJudge(limit?: number): Promise<VoiceList> {
  if ((await registerContributor()) !== "registered") return { status: "offline" };
  let result;
  try {
    result = await api.GET("/api/v1/validation-tasks", { params: { query: { limit } } });
  } catch {
    return { status: "offline" };
  }
  if (!result.data) {
    return isAccountRequired(result.response.status, result.error) ? { status: "account-required" } : { status: "offline" };
  }
  const judged = new Set((await db.validation.toArray()).map((row) => row.recordingId));
  const voices = result.data
    .filter((task) => !judged.has(task.id))
    .map((task) => ({
      id: task.id,
      audioUrl: task.audioUrl,
      mission: task.prompt ? missionFromTask(task.prompt) : null,
    }));
  return { status: "ready", voices };
}

/**
 * Downloads the audio of a voice with the token of the phone (the file is not
 * public) and returns an object url, or null when it cannot be downloaded.
 */
async function downloadVoice(voice: VoiceToJudge, signal: AbortSignal): Promise<string | null> {
  try {
    const contributor = await db.contributor.toCollection().first();
    if (!contributor?.deviceToken) return null;
    const response = await fetch(apiFileUrl(voice.audioUrl), {
      headers: { "X-Device-Token": contributor.deviceToken },
      signal,
    });
    if (!response.ok) return null;
    return URL.createObjectURL(await response.blob());
  } catch {
    return null;
  }
}

export type VoiceDownloads = {
  /** Object url of a voice (null: it cannot be downloaded). Joins its download when already started or done. */
  get: (voice: VoiceToJudge) => Promise<string | null>;
  /** Stops the download of a voice and releases its object url. */
  release: (voiceId: string) => void;
  releaseAll: () => void;
};

/** The voices of a listening screen on their way or ready, each downloaded once, so the next one can be fetched ahead. */
export function createVoiceDownloads(): VoiceDownloads {
  const started = new Map<string, { controller: AbortController; url: Promise<string | null> }>();

  function release(voiceId: string): void {
    const download = started.get(voiceId);
    if (!download) return;
    started.delete(voiceId);
    download.controller.abort();
    void download.url.then((url) => url && URL.revokeObjectURL(url));
  }

  return {
    get(voice) {
      const known = started.get(voice.id);
      if (known) return known.url;
      const controller = new AbortController();
      const download = { controller, url: downloadVoice(voice, controller.signal) };
      started.set(voice.id, download);
      // A failed download is forgotten: a voice fetched ahead during a cut is asked again when its turn comes.
      void download.url.then((url) => {
        if (!url && started.get(voice.id) === download) started.delete(voice.id);
      });
      return download.url;
    },
    release,
    releaseAll: () => [...started.keys()].forEach(release),
  };
}

/** Keeps the verdict on the phone, then tries to send it (it stays here until received). */
export async function giveVerdict(voiceId: string, approved: boolean): Promise<void> {
  // A voice is judged once: a second verdict on the same voice is never written.
  await db.transaction("rw", db.validation, async () => {
    if ((await db.validation.where("recordingId").equals(voiceId).count()) > 0) return;
    await db.validation.add({
      id: crypto.randomUUID(),
      recordingId: voiceId,
      isApproved: approved,
      createdAt: new Date().toISOString(),
      uploadStatus: "local",
    });
  });
  void sendPendingVotes();
}
