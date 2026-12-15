/**
 * Limits of the local check of a new recording (MOB-02) and the audio
 * formats asked to MediaRecorder (MOB-03). Values are demo defaults:
 * tune them here, the recording code reads them from this file only.
 */
export const recordingLimits = {
  /** Shorter than this, the recording is refused as too short. */
  minDurationMs: 1_000,
  /** Recording stops by itself and is refused past this length. */
  maxDurationMs: 15_000,
  /**
   * Average loudness under which the recording is refused as too quiet,
   * in dBFS (0 is the loudest; normal speech near the phone is about -30).
   */
  minLoudnessDb: -45,
} as const;

/**
 * MIME types tried in order with MediaRecorder.isTypeSupported(); the
 * first supported one is used.
 * - Opus in WebM: Chrome and other Chromium browsers on Android.
 * - AAC in MP4: Safari on iPhone, which has no WebM recording.
 */
export const preferredRecordingMimeTypes = [
  "audio/webm;codecs=opus",
  "audio/mp4;codecs=mp4a.40.2",
  "audio/mp4",
] as const;
