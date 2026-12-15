/**
 * Local storage of the phone (IndexedDB through Dexie), mirroring the
 * tables of section 8 of the feature document. Only the shape lives here,
 * no business logic. To change the shape, add a new `this.version(n + 1)`
 * block below the last one: never edit a released version.
 */
import { Dexie, type EntityTable } from "dexie";
import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type ContributorRow = {
  /** Anonymous id created on the phone (SIM-04). */
  id: string;
  mode: "simple" | "challenger";
  language: Schemas["Language"];
  /** Challenger mode only (CHA-02). */
  phone?: string;
  email?: string;
  region?: string;
  ageRange?: Schemas["AgeRange"];
  gender?: Schemas["Gender"];
  consentVersion?: string;
  consentedAt?: string;
  /** Spoken "yes" kept as proof of consent (SIM-03). */
  consentAudio?: Blob;
};

export type PromptRow = {
  id: string;
  type: Schemas["PromptType"];
  theme: Schemas["Theme"];
  text?: string;
  imageUrl?: string;
  /** Spoken instruction in the chosen language (SIM-05). */
  instructionAudioUrl?: string;
};

export type AssignmentRow = {
  id: string;
  promptId: string;
  /** End of the reservation of the batch (API-03). */
  expiresAt: string;
};

export type UploadStatus = "local" | "pending" | "sent";

export type RecordingRow = {
  /** UUID created on the phone, so a resent recording is not doubled (MOB-05). */
  id: string;
  promptId: string;
  language: Schemas["Language"];
  audio: Blob;
  mimeType: string;
  durationMs: number;
  loudnessDb: number;
  recordedAt: string;
  uploadStatus: UploadStatus;
  /** Number of sending attempts already made (MOB-03). */
  attempts: number;
};

export type ValidationRow = {
  id: string;
  recordingId: string;
  isApproved: boolean;
  rejectionReason?: Schemas["RejectionReason"];
  createdAt: string;
};

export type RewardEventRow = {
  id: string;
  type: Schemas["RewardEventType"];
  points: number;
  status: Schemas["RewardStatus"];
  recordingId?: string;
  validationId?: string;
  createdAt: string;
};

class KumakaanDatabase extends Dexie {
  contributor!: EntityTable<ContributorRow, "id">;
  prompt!: EntityTable<PromptRow, "id">;
  assignment!: EntityTable<AssignmentRow, "id">;
  recording!: EntityTable<RecordingRow, "id">;
  validation!: EntityTable<ValidationRow, "id">;
  rewardEvent!: EntityTable<RewardEventRow, "id">;

  constructor() {
    super("kumakaan");
    // Primary key first, then the indexed fields.
    this.version(1).stores({
      contributor: "id",
      prompt: "id",
      assignment: "id, promptId, expiresAt",
      recording: "id, promptId, uploadStatus",
      validation: "id, recordingId",
      rewardEvent: "id, status",
    });
  }
}

// TODO(MOB-01): fill prompt and assignment from the downloaded batch.
// TODO(MOB-03): read and update recording.uploadStatus from the sending queue.
export const db = new KumakaanDatabase();
