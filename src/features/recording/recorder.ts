/**
 * Records the voice with MediaRecorder. The format comes from
 * config/recording.ts. The recording ends when stop() is called or when the
 * maximum duration is reached.
 */
import { preferredRecordingMimeTypes, recordingLimits } from "@/config/recording";

export type Take = {
  blob: Blob;
  mimeType: string;
  durationMs: number;
};

/** "denied": the person or the phone refused the microphone. "unavailable": no microphone or recorder. */
export class MicrophoneError extends Error {
  constructor(readonly reason: "denied" | "unavailable") {
    super(reason);
  }
}

/**
 * Makes sure the microphone is allowed. Asks the browser only when needed:
 * nothing is asked when the permission is already granted. `beforeAsking`
 * runs just before the browser prompt (to say "press Allow"). Throws a
 * MicrophoneError when the microphone is refused or missing.
 */
export async function requestMicrophoneAccess(beforeAsking?: () => Promise<void>): Promise<void> {
  if (!navigator.mediaDevices?.getUserMedia) throw new MicrophoneError("unavailable");

  // Permissions API: not available everywhere, then the prompt is the only way to know.
  let state: PermissionState | null = null;
  try {
    state = (await navigator.permissions.query({ name: "microphone" as PermissionName })).state;
  } catch {
    state = null;
  }
  if (state === "granted") return;
  if (state === "denied") throw new MicrophoneError("denied");

  await beforeAsking?.();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
  } catch (error) {
    const missing = error instanceof DOMException && error.name === "NotFoundError";
    throw new MicrophoneError(missing ? "unavailable" : "denied");
  }
}

export async function startRecording(
  onFinished: (take: Take) => void,
): Promise<{ stop: () => void }> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    throw new MicrophoneError("unavailable");
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    throw new MicrophoneError("denied");
  }

  const mimeType = preferredRecordingMimeTypes.find((type) => MediaRecorder.isTypeSupported(type));
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks: Blob[] = [];
  const startedAt = Date.now();

  function stop() {
    if (recorder.state !== "inactive") recorder.stop();
  }
  const limitTimer = setTimeout(stop, recordingLimits.maxDurationMs);

  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  recorder.onstop = () => {
    clearTimeout(limitTimer);
    stream.getTracks().forEach((track) => track.stop());
    const type = recorder.mimeType || mimeType || "";
    onFinished({
      blob: new Blob(chunks, { type }),
      mimeType: type,
      durationMs: Date.now() - startedAt,
    });
  };
  recorder.start();
  return { stop };
}
