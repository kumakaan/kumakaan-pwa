/**
 * Voices of other people to listen to and judge (SIM-09): the list comes from
 * the API in the language of the person, the audio of each voice is downloaded
 * one at a time, and a verdict is written on the phone before it is sent.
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

/** Voices to judge, without those already judged on this phone and not yet known by the API. */
export async function loadVoicesToJudge(): Promise<VoiceList> {
  if ((await registerContributor()) !== "registered") return { status: "offline" };
  let result;
  try {
    result = await api.GET("/api/v1/validation-tasks");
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
 * The caller releases the url with URL.revokeObjectURL.
 */
export async function downloadVoice(voice: VoiceToJudge): Promise<string | null> {
  try {
    const contributor = await db.contributor.toCollection().first();
    if (!contributor?.deviceToken) return null;
    const response = await fetch(apiFileUrl(voice.audioUrl), {
      headers: { "X-Device-Token": contributor.deviceToken },
    });
    if (!response.ok) return null;
    return URL.createObjectURL(await response.blob());
  } catch {
    return null;
  }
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
