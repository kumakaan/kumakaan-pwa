/**
 * Sends the verdicts ("oui" or "non" on a voice) given on the phone to the
 * API (SIM-09). The row id is a UUID created on the phone, so sending the
 * same verdict twice never counts twice: the API answers "already received".
 * Called when a verdict is given and when the connection returns.
 */
import { registerContributor } from "@/features/contributor/contributor";
import { api } from "@/lib/api/client";
import { db, type ValidationRow } from "@/lib/db/database";

export type VoteSendOutcome = {
  sent: number;
  /** Verdicts the API will never accept: they are not sent again. */
  refused: number;
  /** True when something is still waiting because the API could not be reached. */
  offline: boolean;
};

/** Most verdicts the API accepts in one call. */
const maxBatch = 100;

type ApiResult = "accepte" | "deja_recu" | "refuse";

/** True for the refusal "403 compte_requis": listening needs a Challenger account. */
export function isAccountRequired(status: number, error: unknown): boolean {
  const code = (error as { error?: { code?: string } } | undefined)?.error?.code;
  return status === 403 && code === "compte_requis";
}

async function waitingVotes(): Promise<ValidationRow[]> {
  return db.validation.where("uploadStatus").anyOf("local", "pending").sortBy("createdAt");
}

/** After a cut, asks the API which verdicts it already has, so none is sent for nothing. */
async function dropAlreadyReceived(rows: ValidationRow[]): Promise<ValidationRow[]> {
  const retried = rows.filter((row) => row.uploadStatus === "pending");
  if (retried.length === 0) return rows;
  try {
    const { data } = await api.POST("/api/v1/sync/status", {
      body: { recordingIds: [], validationIds: retried.map((row) => row.id) },
    });
    if (!data) return rows;
    const received = new Set(data.receivedValidations);
    await db.validation.bulkUpdate(
      rows.filter((row) => received.has(row.id)).map((row) => ({ key: row.id, changes: { uploadStatus: "sent" as const } })),
    );
    return rows.filter((row) => !received.has(row.id));
  } catch {
    return rows;
  }
}

async function run(): Promise<VoteSendOutcome> {
  const outcome: VoteSendOutcome = { sent: 0, refused: 0, offline: false };
  if ((await registerContributor()) !== "registered") {
    outcome.offline = (await waitingVotes()).length > 0;
    return outcome;
  }
  // The API takes at most 100 verdicts at a time: the rest goes in a next round.
  const rows = await dropAlreadyReceived((await waitingVotes()).slice(0, maxBatch));
  if (rows.length === 0) return outcome;

  let result;
  try {
    result = await api.POST("/api/v1/validations", {
      body: {
        items: rows.map((row) => ({
          id: row.id,
          recordingId: row.recordingId,
          vote: row.isApproved ? ("oui" as const) : ("non" as const),
          reason: row.rejectionReason,
        })),
      },
    });
  } catch {
    outcome.offline = true;
    return outcome;
  }

  if (!result.data) {
    const status = result.response.status;
    // 401: verifySession deals with it. 5xx, 429 and the rest: tried again later.
    if (status === 422 || isAccountRequired(status, result.error)) {
      // The API will never accept this batch as it is (or this phone has no Challenger account): do not loop on it.
      await db.validation.bulkUpdate(rows.map((row) => ({ key: row.id, changes: { uploadStatus: "refused" as const } })));
      outcome.refused = rows.length;
      return outcome;
    }
    await db.validation.bulkUpdate(
      rows.filter((row) => row.uploadStatus === "local").map((row) => ({ key: row.id, changes: { uploadStatus: "pending" as const } })),
    );
    outcome.offline = true;
    return outcome;
  }

  const answers = new Map<string, ApiResult>(result.data.items.map((item) => [item.id, item.result]));
  for (const row of rows) {
    const answer = answers.get(row.id);
    if (answer === "accepte" || answer === "deja_recu") {
      await db.validation.update(row.id, { uploadStatus: "sent" });
      outcome.sent += 1;
    } else if (answer === "refuse") {
      await db.validation.update(row.id, { uploadStatus: "refused" });
      outcome.refused += 1;
    } else {
      // No answer for this verdict: it stays waiting.
      outcome.offline = true;
    }
  }
  // A full round means there may be more waiting: go on while the API keeps answering.
  if (rows.length === maxBatch && !outcome.offline) {
    const rest = await run();
    return {
      sent: outcome.sent + rest.sent,
      refused: outcome.refused + rest.refused,
      offline: rest.offline,
    };
  }
  return outcome;
}

// Sendings run one after the other, so a verdict is never sent by two runs at once.
let lastRun: Promise<unknown> = Promise.resolve();

/** Sends every verdict not yet received. */
export function sendPendingVotes(): Promise<VoteSendOutcome> {
  const result = lastRun.then(run);
  lastRun = result.catch(() => undefined);
  return result;
}
