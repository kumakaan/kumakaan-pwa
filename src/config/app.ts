/**
 * App-wide constants taken from the feature document
 * (docs/kumakaan-fonctionnalites.md). The server stays the authority for
 * the rules; the app uses these values to show the expected outcome while
 * it is offline.
 */
export const appConfig = {
  name: "Koumakaan",
  /**
   * Version of the consent text the person hears (SIM-02). Change it with
   * the consent audio, so the new version and date are stored again.
   */
  consentVersion: "2026-12-01",
  /** Missions downloaded and reserved at once (MOB-01, API-03). */
  missionBatchSize: 10,
  /** How long a batch stays reserved for the person (API-03). */
  batchReservationHours: 48,
  /** Points of a validated recording, shown as pending until confirmed (CHA-05, CHA-07). */
  pointsPerValidatedRecording: 10,
  /** Points of a validation made by the person (CHA-05). */
  pointsPerValidation: 2,
} as const;
