"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { CheckIcon, LanguageIcon, MicIcon, RetryIcon, StopIcon } from "@/components/ui/icons";
import { PageShell } from "@/components/ui/page-shell";
import { AppHeader } from "@/features/challenger/app-header";
import { useTypedInput } from "@/features/challenger/use-typed-input";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { MissionCard } from "@/features/missions/mission-card";
import { sayMission, useMissions } from "@/features/missions/missions";
import { MicrophoneError, startRecording, type Take } from "@/features/recording/recorder";
import { SendStatus, useLastRecording, useRecordingsToday } from "@/features/sync/send-status";
import { SoundBars } from "@/components/ui/waves";
import { sendPending } from "@/features/sync/send-queue";
import { guideUrl, voicePhrases } from "@/config/voice";
import { db } from "@/lib/db/database";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

type Phase =
  | { name: "ready" }
  | { name: "recording" }
  | { name: "review"; take: Take }
  | { name: "error"; message: string };

const micMessages = {
  denied: "Le téléphone n'entend pas votre voix. Autorisez le micro dans les réglages, puis réessayez.",
  unavailable: "Le micro ne marche pas sur ce téléphone. Essayez avec un autre téléphone.",
} as const;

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
  // True while the browser is asked for the microphone: the explanation is shown meanwhile.
  const [asking, setAsking] = useState(false);
  // Set from the tap on "Parler" until the microphone is open or refused: a second tap must not record twice.
  const request = useRef<AbortController | null>(null);
  const recorder = useRef<{ stop: () => void } | null>(null);
  const take = phase.name === "review" ? phase.take : null;
  // True from the tap on "Garder" until the next mission: a second tap must not keep the mission twice.
  const keeping = useRef(false);
  // A voice the API refused because the mission was already done is nothing to show or redo.
  const shownRecording = lastRecording?.missionAlreadyDone ? null : lastRecording;

  useEffect(() => {
    // undefined means not known yet (hydration): only a real "none" leads back to the language.
    if (language === null) router.replace("/langue");
  }, [language, router]);

  // Screen left while the microphone is asked for: no recording may start (the state outlives the screen, so reset it).
  useLayoutEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
      setAsking(false);
    },
    [],
  );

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
    // The guide of the language, when it has one.
    if (language) void voice.auto.speak("no-mission", language);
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
    if (!language || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    voice.stop();
    try {
      const started = await startRecording((finished) => setPhase({ name: "review", take: finished }), {
        signal: controller.signal,
        // The explanation is shown (and said when it has audio) only when the browser is going to ask.
        beforeAsking: async () => {
          setAsking(true);
          // After a refusal, the explanation takes the place of the error.
          setPhase({ name: "ready" });
          await voice.auto.speak("allow-microphone", language);
        },
      });
      if (!started) return;
      recorder.current = started;
      setPhase({ name: "recording" });
    } catch (error) {
      if (controller.signal.aborted) return;
      const reason = error instanceof MicrophoneError ? error.reason : "unavailable";
      setPhase({ name: "error", message: micMessages[reason] });
    } finally {
      // Aborted: the screen was left and already reset, a newer request may be running.
      if (!controller.signal.aborted) {
        request.current = null;
        setAsking(false);
      }
    }
  }

  async function keep() {
    if (!take || !language || !mission || keeping.current) return;
    keeping.current = true;
    voice.stop();
    try {
      // A mission is done once: the check and the write are one step.
      await db.transaction("rw", db.recording, async () => {
        // A voice whose mission the API freed again (rejected or removed) does not count.
        const done = await db.recording.where("promptId").equals(mission.id).filter((row) => !row.missionFreed).count();
        if (done > 0) return;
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
      });
      void sendPending();
      await voice.auto.speak("saved", language);
      if (!navigator.onLine) await voice.auto.speak("no-connection", language);
      setPhase({ name: "ready" });
      next();
    } finally {
      keeping.current = false;
    }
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
        <MissionCard mission={mission} onReplay={() => void sayMission(mission, voice.manual)} />
        <div className="flex flex-col gap-md max-web:mt-auto">
          {shownRecording && <SendStatus status={shownRecording.uploadStatus} />}
          <div className="flex flex-col items-center gap-md">
            {phase.name === "review" ? (
              <>
                <BigButton tone="success" shape="main" icon={<CheckIcon />} label="Garder" onClick={keep} />
                <BigButton tone="light" shape="wide" icon={<RetryIcon />} label="Refaire" onClick={retry} />
              </>
            ) : shownRecording?.uploadStatus === "refused" ? (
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
                {asking && (
                  <p role="status" className="text-center text-hint text-muted">
                    {voicePhrases["allow-microphone"]}
                  </p>
                )}
                {typed && <p className="text-hint text-muted">Ou appuyez sur Espace ou Entrée</p>}
              </>
            )}
          </div>
        </div>
      </main>
    </PageShell>
  );
}
