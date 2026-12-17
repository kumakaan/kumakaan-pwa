/**
 * Sends the voices kept on the phone to the API (MOB-03, MOB-05). The row
 * id is the UUID created on the phone, so sending the same voice twice
 * never creates a duplicate: the API answers "already received".
 * Called when a voice is kept, when the connection returns and at start.
 */
import { registerContributor } from "@/features/contributor/contributor";
import { api } from "@/lib/api/client";
import { db, type RecordingRow } from "@/lib/db/database";

export type SendOutcome = {
  sent: number;
  /** Voices the API will never accept: the person must redo them. */
  refused: number;
  /** True when something is still waiting because the API could not be reached. */
  offline: boolean;
};

type RowResult = "sent" | "refused" | "retry" | "offline" | "unauthorized";

async function sha256Hex(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fileName(mimeType: string): string {
  return mimeType.startsWith("audio/webm") ? "voice.webm" : "voice.m4a";
}

async function markAttempt(row: RecordingRow, status: "pending" | "refused"): Promise<void> {
  await db.recording.update(row.id, { uploadStatus: status, attempts: row.attempts + 1 });
}

/** The API has the voice: keep only its status, free the audio and the mission files. */
async function markSent(row: RecordingRow): Promise<void> {
  await db.recording.update(row.id, {
    uploadStatus: "sent",
    audio: undefined,
    attempts: row.attempts + 1,
  });
  await db.prompt.delete(row.promptId);
}

/** Fields named by a 422: the API gives them as details.field or as details.errors[].field. */
function failedFields(error: unknown): string[] {
  const details = (error as { error?: { details?: { field?: unknown; errors?: unknown } } })?.error?.details;
  const fields: unknown[] = [details?.field];
  if (Array.isArray(details?.errors)) fields.push(...details.errors.map((item: { field?: unknown }) => item?.field));
  return fields.filter((field): field is string => typeof field === "string");
}

/** Machine code of an error body of the API, when there is one. */
function errorCode(error: unknown): string | undefined {
  return (error as { error?: { code?: string } } | undefined)?.error?.code;
}

async function sendRow(row: RecordingRow): Promise<RowResult> {
  if (!row.audio) return "sent";
  const fields = {
    id: row.id,
    durationMs: row.durationMs,
    recordedAt: row.recordedAt,
    promptId: row.promptId,
    checksumSha256: await sha256Hex(row.audio),
    // The contract types a file as a string: the real Blob goes in the form below.
    file: row.audio as unknown as string,
  };
  const audio = row.audio;

  let result;
  try {
    result = await api.POST("/api/v1/recordings", {
      body: fields,
      bodySerializer: () => {
        const form = new FormData();
        for (const [name, value] of Object.entries(fields)) {
          if (value === undefined) continue;
          if (name === "file") form.append(name, audio, fileName(row.mimeType));
          else form.append(name, String(value));
        }
        return form;
      },
    });
  } catch {
    return "offline";
  }

  if (result.data) {
    await markSent(row);
    return "sent";
  }
  const status = result.response.status;
  if (status === 401) return "unauthorized";
  // The API answers 422 with this code (a 409 is also accepted): the person already did this mission.
  if ((status === 422 || status === 409) && errorCode(result.error) === "mission_deja_faite") {
    await db.recording.update(row.id, {
      uploadStatus: "refused",
      attempts: row.attempts + 1,
      audio: undefined,
      missionAlreadyDone: true,
    });
    await db.prompt.delete(row.promptId);
    return "refused";
  }
  if (status === 409) {
    // The id belongs to another phone: send the same voice again under a new id (one step, so the mission is never free in between).
    await db.transaction("rw", db.recording, async () => {
      await db.recording.delete(row.id);
      await db.recording.add({ ...row, id: crypto.randomUUID(), uploadStatus: "pending", attempts: row.attempts + 1 });
    });
    return "retry";
  }
  // Includes a missing or unknown promptId: the API will never accept this voice.
  if (status === 422 && !failedFields(result.error).includes("checksumSha256")) {
    await markAttempt(row, "refused");
    return "refused";
  }
  await markAttempt(row, "pending");
  return status === 422 ? "retry" : "offline";
}

/** After a long cut, asks the API what it already has so nothing is sent twice for nothing. */
async function dropAlreadyReceived(rows: RecordingRow[]): Promise<RecordingRow[]> {
  const retried = rows.filter((row) => row.attempts > 0);
  if (retried.length === 0) return rows;
  try {
    const { data } = await api.POST("/api/v1/sync/status", {
      body: { recordingIds: retried.map((row) => row.id), validationIds: [] },
    });
    if (!data) return rows;
    const received = new Set(data.receivedRecordings);
    for (const row of rows.filter((item) => received.has(item.id))) await markSent(row);
    return rows.filter((row) => !received.has(row.id));
  } catch {
    return rows;
  }
}

async function run(canRegisterAgain: boolean): Promise<SendOutcome> {
  const outcome: SendOutcome = { sent: 0, refused: 0, offline: false };
  if ((await registerContributor()) !== "registered") {
    outcome.offline = (await db.recording.where("uploadStatus").anyOf("local", "pending").count()) > 0;
    return outcome;
  }

  const waiting = await db.recording.where("uploadStatus").anyOf("local", "pending").sortBy("recordedAt");
  for (const row of await dropAlreadyReceived(waiting)) {
    const result = await sendRow(row);
    if (result === "sent") outcome.sent += 1;
    else if (result === "refused") outcome.refused += 1;
    else if (result === "offline") {
      outcome.offline = true;
      break;
    } else if (result === "unauthorized") {
      // The token was revoked: register the phone again, then send what is left.
      const contributor = await db.contributor.toCollection().first();
      if (contributor) await db.contributor.update(contributor.id, { deviceToken: undefined });
      if (!canRegisterAgain) {
        outcome.offline = true;
        break;
      }
      const rest = await run(false);
      return {
        sent: outcome.sent + rest.sent,
        refused: outcome.refused + rest.refused,
        offline: rest.offline,
      };
    }
  }
  return outcome;
}

// Sendings run one after the other, so a voice is never sent by two runs at once.
let lastRun: Promise<unknown> = Promise.resolve();

/** Sends every voice not yet received. */
export function sendPending(): Promise<SendOutcome> {
  const result = lastRun.then(() => run(true));
  lastRun = result.catch(() => undefined);
  return result;
}
