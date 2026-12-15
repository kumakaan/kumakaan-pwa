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
