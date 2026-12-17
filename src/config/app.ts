/**
 * App-wide constants taken from the feature document
 * (docs/kumakaan-fonctionnalites.md). The server stays the authority for
 * the rules; the app uses these values to show the expected outcome while
 * it is offline.
 */
export const appConfig = {
  name: "Koumakaan",
  /** Contact shown in the terms of use. TODO: confirm the real address with the team before production. */
  contactEmail: "contact@kumakaan.gn",
  /**
   * Version of the consent text the person hears (SIM-02). Change it with
   * the consent audio, so the new version and date are stored again.
   */
  consentVersion: "2026-12-01",
  /** Missions downloaded and reserved at once (MOB-01, API-03), and voices to judge asked for at once. */
  batchSize: 10,
  /** Most missions or voices the API sends in one answer (TASKS_BATCH_MAX of the API). */
  batchRequestMax: 50,
  /** How long a batch stays reserved for the person (API-03). */
  batchReservationHours: 48,
  /** Points of a validated recording, shown as pending until confirmed (CHA-05, CHA-07). */
  pointsPerValidatedRecording: 10,
  /** Points of a validation made by the person (CHA-05). */
  pointsPerValidation: 2,
} as const;
