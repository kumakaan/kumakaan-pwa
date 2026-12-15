"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import {
  CheckIcon,
  MicIcon,
  RetryIcon,
  SpeakerIcon,
  StopIcon,
} from "@/components/ui/icons";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { demoMissions } from "@/features/missions/demo-missions";
import { MicrophoneError, startRecording, type Take } from "@/features/recording/recorder";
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

/** Mission screen (SIM-05 to SIM-08): picture and instruction, one microphone button, listen back, keep or retry. */
export default function MissionPage() {
  const router = useRouter();
  const language = useStoredLanguage();
  const [missionIndex, setMissionIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>({ name: "ready" });
  const recorder = useRef<{ stop: () => void } | null>(null);
  const mission = demoMissions[missionIndex];
  const take = phase.name === "review" ? phase.take : null;

  useEffect(() => {
    if (!language) router.replace("/");
  }, [language, router]);

  // Say the instruction when a mission appears.
  useEffect(() => {
    if (language) void speakText(mission.instruction);
    return stopSpeaking;
  }, [language, mission]);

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

  if (!language) return null;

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
    if (!take || !language) return;
    stopSpeaking();
    await db.recording.add({
      id: crypto.randomUUID(),
      promptId: mission.id,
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
    await speak("saved", language);
    setPhase({ name: "ready" });
    setMissionIndex((index) => (index + 1) % demoMissions.length);
  }

  function retry() {
    stopSpeaking();
    setPhase({ name: "ready" });
  }

  return (
    <main className="mx-auto flex w-full max-w-content flex-1 flex-col items-center gap-md p-md">
      {/* eslint-disable-next-line @next/next/no-img-element -- local illustration, no resizing needed */}
      <img src={mission.imageUrl} alt={mission.imageAlt} className="aspect-square w-full rounded-action" />
      <p className="text-center text-hint">{mission.instruction}</p>

      {phase.name === "review" ? (
        <div className="grid w-full grid-cols-2 gap-md">
          <BigButton tone="success" shape="wide" icon={<CheckIcon />} label="Garder" onClick={keep} />
          <BigButton tone="primary" shape="wide" icon={<RetryIcon />} label="Refaire" onClick={retry} />
        </div>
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
            onClick={() => void speakText(mission.instruction)}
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
