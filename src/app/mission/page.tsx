"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import {
  CheckIcon,
  EarIcon,
  LanguageIcon,
  MicIcon,
  RetryIcon,
  SpeakerIcon,
  StopIcon,
} from "@/components/ui/icons";
import { ChallengerButton } from "@/features/challenger/challenger-button";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { useMissions, type Mission } from "@/features/missions/missions";
import { MicrophoneError, startRecording, type Take } from "@/features/recording/recorder";
import { SendStatus, useLastRecording } from "@/features/sync/send-status";
import { sendPending } from "@/features/sync/send-queue";
import { voicePhrases } from "@/config/voice";
import { db } from "@/lib/db/database";
import { playAudioUrl, speak, speakText, stopSpeaking } from "@/lib/voice/speak";

type Phase =
  | { name: "ready" }
  | { name: "recording" }
  | { name: "review"; take: Take }
  | { name: "error"; message: string };

const micAnnouncedKey = "kumakaan.mic-announced";

const micMessages = {
  denied:
    "Le téléphone n'entend pas votre voix. Autorisez le micro dans les réglages, puis réessayez.",
  unavailable: "Le micro ne marche pas sur ce téléphone. Essayez avec un autre téléphone.",
} as const;

/** Says the instruction of a mission: its audio, or the French text when there is none. */
async function sayMission(mission: Mission): Promise<void> {
  const played = mission.audioUrl ? await playAudioUrl(mission.audioUrl) : false;
  if (!played) await speakText(mission.instruction);
}

/** Small icon button that opens the language choice; the session is kept. */
function ChangeLanguageButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.push("/langue")}
      aria-label="Changer de langue"
      className="flex min-h-touch min-w-touch items-center justify-center rounded-control text-muted"
    >
      <LanguageIcon />
    </button>
  );
}

/** Small button with a word that opens the listen and judge screen (SIM-09). */
function ListenButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.push("/ecouter")}
      className="flex min-h-touch items-center gap-xs rounded-control px-sm text-hint font-bold text-muted"
    >
      <EarIcon />
      Écouter
    </button>
  );
}

/** Top row of the mission screen: the Challenger invitation, listening and the language choice. */
function TopBar() {
  return (
    <header className="flex w-full items-center justify-between gap-sm">
      <ChallengerButton />
      <div className="flex items-center">
        <ListenButton />
        <ChangeLanguageButton />
      </div>
    </header>
  );
}

/** Mission screen (SIM-05 to SIM-08): picture and instruction, one microphone button, listen back, keep or retry. */
export default function MissionPage() {
  const router = useRouter();
  const language = useStoredLanguage();
  const { status, mission, next, reload } = useMissions(language);
  const lastRecording = useLastRecording();
  const [phase, setPhase] = useState<Phase>({ name: "ready" });
  const recorder = useRef<{ stop: () => void } | null>(null);
  const take = phase.name === "review" ? phase.take : null;

  useEffect(() => {
    // undefined means not known yet (hydration): only a real "none" leads back to the language.
    if (language === null) router.replace("/langue");
  }, [language, router]);

  // Say the instruction when a mission appears.
  useEffect(() => {
    if (language && mission) void sayMission(mission);
    return stopSpeaking;
  }, [language, mission]);

  useEffect(() => {
    if (status === "empty") void speakText(voicePhrases["no-mission"]);
  }, [status]);

  // Play the recording back, then ask to keep or retry (SIM-07).
  useEffect(() => {
    if (!take || !language) return;
    const url = URL.createObjectURL(take.blob);
    let cancelled = false;
    void (async () => {
      await speak("listen-to-your-voice", language);
      if (cancelled) return;
      await playAudioUrl(url);
      if (cancelled) return;
      await speak("keep-or-retry", language);
    })();
    return () => {
      cancelled = true;
      stopSpeaking();
      URL.revokeObjectURL(url);
    };
  }, [take, language]);

  if (!language || status === "loading") return null;

  if (!mission) {
    return (
      <div className="mx-auto flex w-full max-w-content flex-1 flex-col gap-md p-md">
        <TopBar />
        <main className="flex flex-1 flex-col justify-center gap-md">
          <p role="status" className="text-center text-hint">
            {voicePhrases["no-mission"]}
          </p>
          <BigButton tone="primary" shape="wide" icon={<RetryIcon />} label="Réessayer" onClick={reload} />
        </main>
      </div>
    );
  }

  async function startMicrophone() {
    if (!language) return;
    stopSpeaking();
    if (!localStorage.getItem(micAnnouncedKey)) {
      localStorage.setItem(micAnnouncedKey, "yes");
      await speak("allow-microphone", language);
    }
    try {
      recorder.current = await startRecording((finished) =>
        setPhase({ name: "review", take: finished }),
      );
      setPhase({ name: "recording" });
    } catch (error) {
      const reason = error instanceof MicrophoneError ? error.reason : "unavailable";
      const message = micMessages[reason];
      setPhase({ name: "error", message });
      void speakText(message);
    }
  }

  async function keep() {
    if (!take || !language || !mission) return;
    stopSpeaking();
    await db.recording.add({
      id: crypto.randomUUID(),
      promptId: mission.fromApi ? mission.id : undefined,
      demoTheme: mission.fromApi ? undefined : mission.demoTheme,
      language: language.id,
      audio: take.blob,
      mimeType: take.mimeType,
      durationMs: take.durationMs,
      // TODO(MOB-02): measure the loudness once the local check exists.
      loudnessDb: 0,
      recordedAt: new Date().toISOString(),
      uploadStatus: "local",
      attempts: 0,
    });
    void sendPending();
    await speak("saved", language);
    if (!navigator.onLine) await speak("no-connection", language);
    setPhase({ name: "ready" });
    next();
  }

  // The API will never accept this voice: drop it and offer the mission again.
  async function redoRefused() {
    if (lastRecording) await db.recording.delete(lastRecording.id);
    setPhase({ name: "ready" });
    reload();
  }

  function retry() {
    stopSpeaking();
    setPhase({ name: "ready" });
  }

  return (
    <main className="mx-auto flex w-full max-w-content flex-1 flex-col items-center gap-md p-md">
      <TopBar />
      {mission.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- picture kept on the phone, no resizing needed
        <img src={mission.imageUrl} alt={mission.imageAlt} className="aspect-square w-full rounded-action" />
      )}
      <p className="text-center text-hint">{mission.instruction}</p>
      {lastRecording && <SendStatus status={lastRecording.uploadStatus} />}

      {phase.name === "review" ? (
        <div className="grid w-full grid-cols-2 gap-md">
          <BigButton tone="success" shape="wide" icon={<CheckIcon />} label="Garder" onClick={keep} />
          <BigButton tone="primary" shape="wide" icon={<RetryIcon />} label="Refaire" onClick={retry} />
        </div>
      ) : lastRecording?.uploadStatus === "refused" ? (
        <>
          <p role="alert" className="text-center text-hint">
            {voicePhrases["send-refused"]}
          </p>
          <BigButton tone="primary" shape="wide" icon={<RetryIcon />} label="Refaire" onClick={redoRefused} />
        </>
      ) : phase.name === "error" ? (
        <>
          <p role="alert" className="text-center text-hint">
            {phase.message}
          </p>
          <BigButton
            tone="primary"
            shape="wide"
            icon={<RetryIcon />}
            label="Réessayer"
            onClick={startMicrophone}
          />
        </>
      ) : (
        <>
          <BigButton
            tone={phase.name === "recording" ? "danger" : "primary"}
            shape="round"
            icon={phase.name === "recording" ? <StopIcon /> : <MicIcon />}
            label={phase.name === "recording" ? "Arrêter" : "Parler"}
            onClick={phase.name === "recording" ? () => recorder.current?.stop() : startMicrophone}
          />
          <button
            type="button"
            onClick={() => void sayMission(mission)}
            className="flex min-h-touch items-center gap-sm rounded-control px-md text-hint font-bold"
          >
            <SpeakerIcon />
            Réécouter la consigne
          </button>
        </>
      )}
    </main>
  );
}
