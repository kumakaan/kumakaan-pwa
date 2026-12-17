/**
 * Local storage of the phone (IndexedDB through Dexie), mirroring the
 * tables of section 8 of the feature document. Only the shape lives here,
 * no business logic. To change the shape, add a new `this.version(n + 1)`
 * block below the last one: never edit a released version.
 */
import { Dexie, type EntityTable } from "dexie";
import type { LanguageId } from "@/config/languages";
import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type ContributorRow = {
  /** Anonymous id created on the phone (SIM-04). */
  id: string;
  mode: "simple" | "challenger";
  language: LanguageId;
  /** Challenger mode only (CHA-02). */
  phone?: string;
  email?: string;
  /** Masked contact of the Challenger account, as given by the API (+224*******12). */
  phoneMasked?: string;
  emailMasked?: string;
  region?: Schemas["Region"];
  ageRange?: Schemas["AgeRange"];
  gender?: Schemas["Gender"];
  consentVersion?: string;
  consentedAt?: string;
  /** Spoken "yes" kept as proof of consent (SIM-03). */
  consentAudio?: Blob;
  /** Given once by the API at registration; missing while the registration waits for a connection. */
  deviceToken?: string;
  /** False while a language change has not reached the API yet (no connection). */
  languageSynced?: boolean;
};

/** A mission of the downloaded batch, with its files kept for offline use (MOB-01). */
export type PromptRow = {
  id: string;
  language: LanguageId;
  kind?: Schemas["PromptKind"];
  /** French word and sentence of the mission, kept for later use. */
  wordFr?: string | null;
  sentenceFr?: string | null;
  /** Text to say, in the language and in French: shown when the mission has neither sentence nor audio. */
  textNative?: string | null;
  textFr?: string | null;
  /** Spoken instruction in the chosen language (SIM-05). */
  audio?: Blob;
  image?: Blob;
};

export type AssignmentRow = {
  id: string;
  promptId: string;
  /** End of the reservation of the batch (API-03). */
  expiresAt: string;
};

/**
 * local: kept on the phone, not sent yet. pending: a sending was tried and
 * will be tried again. sent: received by the API. refused: the API will
 * never accept it, the person must redo it.
 */
export type UploadStatus = "local" | "pending" | "sent" | "refused";

export type RecordingRow = {
  /** UUID created on the phone, so a resent recording is not doubled (MOB-05). */
  id: string;
  promptId: string;
  language: LanguageId;
  /** Removed once the API has received it. */
  audio?: Blob;
  mimeType: string;
  durationMs: number;
  loudnessDb: number;
  recordedAt: string;
  uploadStatus: UploadStatus;
  /** Number of sending attempts already made (MOB-03). */
  attempts: number;
  /** The API refused it because the person already did this mission: nothing to redo, the mission stays hidden. */
  missionAlreadyDone?: boolean;
  /**
   * The API offers this mission again after this voice was sent: the voice was rejected by the votes or
   * removed by a moderator, so it no longer counts as "mission done" on the phone (the row stays for the counters).
   */
  missionFreed?: boolean;
};

export type ValidationRow = {
  id: string;
  recordingId: string;
  isApproved: boolean;
  rejectionReason?: Schemas["RejectionReason"];
  createdAt: string;
  /** Same statuses as a recording: a verdict is sent like a voice. */
  uploadStatus: UploadStatus;
};

export type RewardEventRow = {
  id: string;
  type: string;
  points: number;
  status: string;
  recordingId?: string;
  validationId?: string;
  createdAt: string;
};

/** A language of the last list received from the API, kept for use without a connection. */
export type LanguageRow = {
  /** Language code of the API. */
  code: string;
  name: string;
  nativeName: string;
  /** Path of the name audio, relative to the API. */
  nameAudioPath: string;
  /** Position in the list of the API. */
  position: number;
};

/** Offline pack of a language, from GET /languages/{code}/pack: what the phone keeps to work without a connection. */
export type LanguagePackRow = {
  /** Language code of the API. */
  code: string;
  /** Voice guide key of the API -> absolute url of its audio. Guides not recorded yet are absent. */
  voiceGuides: Record<string, string>;
  /** Regions of the profile options, for the Challenger account without a connection. */
  regions: { code: string; label: string }[];
  savedAt: string;
};

class KumakaanDatabase extends Dexie {
  language!: EntityTable<LanguageRow, "code">;
  languagePack!: EntityTable<LanguagePackRow, "code">;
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
    // Language codes changed from enum names to API codes: older rows could never be sent.
    this.version(2)
      .stores({ prompt: "id, language", recording: "id, promptId, uploadStatus, recordedAt" })
      .upgrade(async (tx) => {
        await tx.table("contributor").clear();
        await tx.table("recording").clear();
      });
    // Languages received from the API, for the language screen without a connection.
    this.version(3).stores({ language: "code, position" });
    // Verdicts waiting to be sent, like the recordings (SIM-09).
    this.version(4)
      .stores({ validation: "id, recordingId, uploadStatus, createdAt" })
      .upgrade(async (tx) => {
        // Rows of an older shape were never sent by the app: nothing waits for them.
        await tx.table("validation").clear();
      });
    // Offline pack of the languages. The demo missions are gone: a voice made on one has no
    // mission the API knows, so it could never be sent and is dropped here.
    this.version(5)
      .stores({ languagePack: "code" })
      .upgrade(async (tx) => {
        await tx
          .table("recording")
          .filter((row) => !row.promptId)
          .delete();
        try {
          localStorage.removeItem("kumakaan.batch-downloaded");
        } catch {
          // No local storage here: nothing to clean.
        }
      });
  }
}

export const db = new KumakaanDatabase();
