"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { CheckIcon, LanguageIcon, MicIcon, RetryIcon, SpeakerIcon, StopIcon } from "@/components/ui/icons";
import { PageShell } from "@/components/ui/page-shell";
import { AppHeader } from "@/features/challenger/app-header";
import { useTypedInput } from "@/features/challenger/use-typed-input";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { useMissions, type Mission } from "@/features/missions/missions";
import { MicrophoneError, startRecording, type Take } from "@/features/recording/recorder";
import type { VoiceResult } from "@/lib/voice/speak";
import { SendStatus, useLastRecording, useRecordingsToday } from "@/features/sync/send-status";
import { SoundBars } from "@/components/ui/waves";
import { sendPending } from "@/features/sync/send-queue";
import { guideUrl, voicePhrases } from "@/config/voice";
import { db } from "@/lib/db/database";
import { useScreenVoice, type VoiceChannel } from "@/features/voice/use-screen-voice";

type Phase =
  | { name: "ready" }
  | { name: "recording" }
  | { name: "review"; take: Take }
  | { name: "error"; message: string };

const micAnnouncedKey = "kumakaan.mic-announced";

const micMessages = {
  denied: "Le téléphone n'entend pas votre voix. Autorisez le micro dans les réglages, puis réessayez.",
  unavailable: "Le micro ne marche pas sur ce téléphone. Essayez avec un autre téléphone.",
} as const;

/** Says the instruction of a mission: its audio, or the French instruction and text when there is none. */
async function sayMission(mission: Mission, channel: VoiceChannel): Promise<VoiceResult> {
  const result = mission.audioUrl ? await channel.playAudioUrl(mission.audioUrl) : "failed";
  if (result !== "failed") return result;
  return channel.speakText([mission.instruction, mission.text].filter(Boolean).join(" "));
}

/** Mission screen (SIM-05 to SIM-08): picture and instruction, one microphone button, listen back, keep or retry. */
export default function MissionPage() {
  const router = useRouter();
  const voice = useScreenVoice();
  const language = useStoredLanguage();
  const { status, mission, next, reload } = useMissions(language);
  const typed = useTypedInput();
  const lastRecording = useLastRecording();
  const keptToday = useRecordingsToday();
  const [phase, setPhase] = useState<Phase>({ name: "ready" });
  const recorder = useRef<{ stop: () => void } | null>(null);
  const take = phase.name === "review" ? phase.take : null;

  useEffect(() => {
    // undefined means not known yet (hydration): only a real "none" leads back to the language.
    if (language === null) router.replace("/langue");
  }, [language, router]);

  // Say the instruction when a mission appears.
  useEffect(() => {
    let cancelled = false;
    if (language && mission) {
      void (async () => {
        // Stopped (microphone tapped, mission kept, screen left): the instruction must not follow.
        if ((await sayMission(mission, voice.auto)) === "cancelled" || cancelled) return;
        // Then the instruction "press the microphone and speak", only when its guide exists.
        if (voice.isAlive() && guideUrl("mission-instruction", language)) {
          await voice.auto.speak("mission-instruction", language);
        }
      })();
    }
    return () => {
      cancelled = true;
      voice.stop();
    };
  }, [language, mission, voice]);

  useEffect(() => {
    if (status !== "empty") return;
    // The guide of the language when it has one, else the browser voice reads the French text.
    if (language) void voice.auto.speak("no-mission", language);
    else void voice.auto.speakText(voicePhrases["no-mission"]);
  }, [status, voice, language]);

  // Play the recording back, then ask to keep or retry (SIM-07).
  useEffect(() => {
    if (!take || !language) return;
    const url = URL.createObjectURL(take.blob);
    let cancelled = false;
    void (async () => {
      if ((await voice.auto.speak("listen-to-your-voice", language)) === "cancelled" || cancelled) return;
      // The person's own voice: heard back even without guidance.
      if ((await voice.manual.playAudioUrl(url)) === "cancelled" || cancelled) return;
      await voice.auto.speak("keep-or-retry", language);
    })();
    return () => {
      cancelled = true;
      voice.stop();
      URL.revokeObjectURL(url);
    };
  }, [take, language, voice]);

  // Computer keyboard: Space or Enter starts and stops the recording (not while a button has the focus).
  const toggleWithKey = useEffectEvent((event: KeyboardEvent) => {
    if ((event.key !== " " && event.key !== "Enter") || event.repeat) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea, select")) return;
    if (!mission) return;
    if (phase.name === "recording") recorder.current?.stop();
    else if (phase.name === "ready") void startMicrophone();
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    if (!typed) return;
    const listener = (event: KeyboardEvent) => toggleWithKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [typed]);

  if (!language || status === "loading") return null;

  if (!mission) {
    return (
      <PageShell>
        <AppHeader />
        {/* On a phone the message sits in the middle and the buttons under the thumb; on the web they stay together in the middle. */}
        <div className="flex flex-1 flex-col gap-lg web:my-auto web:flex-none">
          <main className="flex flex-1 flex-col justify-center web:flex-none">
            <p role="status" className="text-center text-hint">
              {navigator.onLine
                ? `Il n'y a pas de mission en ${language.label} pour le moment. Changez de langue ou revenez plus tard.`
                : "Pas de connexion, donc pas de mission à enregistrer. Connectez-vous à internet puis réessayez."}
            </p>
          </main>
          <div className="flex flex-col gap-md">
            <BigButton tone="primary" shape="main" icon={<RetryIcon />} label="Réessayer" onClick={reload} />
            <BigButton
              tone="light"
              shape="wide"
              icon={<LanguageIcon />}
              label="Changer de langue"
              onClick={() => router.push("/langue")}
            />
          </div>
        </div>
      </PageShell>
    );
  }

  async function startMicrophone() {
    if (!language) return;
    voice.stop();
    if (!localStorage.getItem(micAnnouncedKey)) {
      localStorage.setItem(micAnnouncedKey, "yes");
      if ((await voice.auto.speak("allow-microphone", language)) === "cancelled") return;
    }
    try {
      recorder.current = await startRecording((finished) => setPhase({ name: "review", take: finished }));
      setPhase({ name: "recording" });
    } catch (error) {
      const reason = error instanceof MicrophoneError ? error.reason : "unavailable";
      const message = micMessages[reason];
      setPhase({ name: "error", message });
      void voice.auto.speakText(message);
    }
  }

  async function keep() {
    if (!take || !language || !mission) return;
    voice.stop();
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
    void sendPending();
    await voice.auto.speak("saved", language);
    if (!navigator.onLine) await voice.auto.speak("no-connection", language);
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
    voice.stop();
    setPhase({ name: "ready" });
  }

  const recording = phase.name === "recording";

  return (
    <PageShell width="wide">
      <AppHeader />
      <main className="flex flex-1 flex-col gap-md web:grid web:grid-cols-2 web:content-center web:items-center web:gap-lg">
        {keptToday > 0 && (
          <p
            role="status"
            className="flex items-center justify-center gap-sm rounded-control bg-surface px-md py-xs text-hint text-accent-text web:col-span-2"
          >
            <MicIcon />
            {keptToday} {keptToday > 1 ? "voix gardées" : "voix gardée"} aujourd&apos;hui
          </p>
        )}
        <section className="overflow-hidden rounded-card border border-border bg-background">
          {mission.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- picture kept on the phone, no resizing needed
            <img src={mission.imageUrl} alt={mission.imageAlt} className="aspect-4/3 w-full object-cover" />
          )}
          <div className={`flex flex-col gap-md ${mission.imageUrl ? "p-md" : "items-center p-lg text-center"}`}>
            {mission.text && <p className="text-title font-bold">{mission.text}</p>}
            {mission.imageUrl ? (
              <div className="flex items-center gap-md">
                <p className="flex-1 text-label font-bold">{mission.instruction}</p>
                <button
                  type="button"
                  onClick={() => void sayMission(mission, voice.manual)}
                  aria-label="Réécouter la consigne"
                  className="flex size-touch shrink-0 items-center justify-center rounded-control bg-primary text-on-primary"
                >
                  <SpeakerIcon />
                </button>
              </div>
            ) : (
              <>
                <p className="text-label font-bold">{mission.instruction}</p>
                <BigButton
                  tone="primary"
                  shape="wide"
                  icon={<SpeakerIcon />}
                  label="Écouter"
                  onClick={() => void sayMission(mission, voice.manual)}
                />
              </>
            )}
          </div>
        </section>
        <div className="flex flex-col gap-md max-web:mt-auto">
          {lastRecording && <SendStatus status={lastRecording.uploadStatus} />}
          <div className="flex flex-col items-center gap-md">
            {phase.name === "review" ? (
              <>
                <BigButton tone="success" shape="main" icon={<CheckIcon />} label="Garder" onClick={keep} />
                <BigButton tone="light" shape="wide" icon={<RetryIcon />} label="Refaire" onClick={retry} />
              </>
            ) : lastRecording?.uploadStatus === "refused" ? (
              <>
                <p role="alert" className="text-center text-hint font-semibold text-error-text">
                  {voicePhrases["send-refused"]}
                </p>
                <BigButton
                  tone="primary"
                  shape="main"
                  icon={<RetryIcon />}
                  label="Refaire"
                  onClick={redoRefused}
                />
              </>
            ) : phase.name === "error" ? (
              <>
                <p role="alert" className="text-center text-hint font-semibold text-error-text">
                  {phase.message}
                </p>
                <BigButton
                  tone="primary"
                  shape="main"
                  icon={<RetryIcon />}
                  label="Réessayer"
                  onClick={startMicrophone}
                />
              </>
            ) : (
              <>
                {recording && (
                  <p role="status" className="flex items-center gap-sm text-hint font-semibold">
                    <span aria-hidden="true" className="size-sm rounded-full bg-rec" />
                    Enregistrement en cours
                    <span className="text-active">
                      <SoundBars />
                    </span>
                  </p>
                )}
                <div className="relative flex items-center justify-center p-sm">
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute size-full rounded-full border-8 border-rec-ring ${
                      recording ? "motion-safe:animate-pulse-ring" : ""
                    }`}
                  />
                  <BigButton
                    tone="rec"
                    shape="round"
                    icon={recording ? <StopIcon /> : <MicIcon />}
                    label={recording ? "Arrêter" : "Parler"}
                    onClick={recording ? () => recorder.current?.stop() : startMicrophone}
                  />
                </div>
                {typed && <p className="text-hint text-muted">Ou appuyez sur Espace ou Entrée</p>}
              </>
            )}
          </div>
        </div>
      </main>
    </PageShell>
  );
}
