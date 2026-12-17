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
 * Reads the microphone permission without opening the microphone: true when
 * it is already granted, false when the browser is going to ask. Throws a
 * MicrophoneError when the microphone is refused or missing.
 */
async function isMicrophoneGranted(): Promise<boolean> {
  if (!navigator.mediaDevices?.getUserMedia) throw new MicrophoneError("unavailable");

  // Permissions API: not available everywhere, then the prompt is the only way to know.
  let state: PermissionState | null = null;
  try {
    state = (await navigator.permissions.query({ name: "microphone" as PermissionName })).state;
  } catch {
    state = null;
  }
  if (state === "denied") throw new MicrophoneError("denied");
  return state === "granted";
}

async function openMicrophone(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (error) {
    const missing = error instanceof DOMException && error.name === "NotFoundError";
    throw new MicrophoneError(missing ? "unavailable" : "denied");
  }
}

function closeMicrophone(stream: MediaStream): void {
  stream.getTracks().forEach((track) => track.stop());
}

/**
 * Makes sure the microphone is allowed. Asks the browser only when needed:
 * nothing is asked when the permission is already granted. `beforeAsking`
 * runs just before the browser prompt (to say "press Allow"). Throws a
 * MicrophoneError when the microphone is refused or missing.
 */
export async function requestMicrophoneAccess(beforeAsking?: () => Promise<void>): Promise<void> {
  if (await isMicrophoneGranted()) return;
  await beforeAsking?.();
  closeMicrophone(await openMicrophone());
}

/**
 * Opens the microphone once and records. `beforeAsking` runs just before the
 * browser prompt, only when there is one. Once `signal` is aborted (screen
 * left) nothing is recorded, the microphone is closed and the answer is null.
 * Aborted during the recording: the microphone is closed at once and the
 * recording is dropped, `onFinished` is not called. A recording already stopped
 * is still given.
 */
export async function startRecording(
  onFinished: (take: Take) => void,
  { beforeAsking, signal }: { beforeAsking?: () => Promise<void>; signal?: AbortSignal } = {},
): Promise<{ stop: () => void } | null> {
  if (typeof MediaRecorder === "undefined") throw new MicrophoneError("unavailable");
  const granted = await isMicrophoneGranted();
  if (signal?.aborted) return null;
  if (!granted) await beforeAsking?.();
  if (signal?.aborted) return null;
  const stream = await openMicrophone();
  if (signal?.aborted) {
    closeMicrophone(stream);
    return null;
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
    closeMicrophone(stream);
    const type = recorder.mimeType || mimeType || "";
    onFinished({
      blob: new Blob(chunks, { type }),
      mimeType: type,
      durationMs: Date.now() - startedAt,
    });
  };
  signal?.addEventListener("abort", () => {
    if (recorder.state === "inactive") return;
    clearTimeout(limitTimer);
    recorder.onstop = null;
    recorder.stop();
    closeMicrophone(stream);
  });
  recorder.start();
  return { stop };
}
