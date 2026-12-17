"use client";

import { useRouter } from "next/navigation";
import {
  Suspense,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { BigButton } from "@/components/ui/big-button";
import { CheckIcon, LanguageIcon, LargeIcon, MicIcon, RetryIcon, SpeakerIcon, StopIcon } from "@/components/ui/icons";
import { PageShell } from "@/components/ui/page-shell";
import { AppHeader } from "@/features/challenger/app-header";
import { useTypedInput } from "@/features/challenger/use-typed-input";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { MissionCard } from "@/features/missions/mission-card";
import { MissionList } from "@/features/missions/mission-list";
import { MissionNav } from "@/features/missions/mission-nav";
import { sayMission, useMissions } from "@/features/missions/missions";
import { ensureLanguageGuides } from "@/features/languages/language-pack";
import { useListNavigation } from "@/features/navigation/list-view";
import { MicrophoneError, startRecording, type Take } from "@/features/recording/recorder";
import { SendStatus, useLastRecording, useRecordingsToday } from "@/features/sync/send-status";
import { SoundBars } from "@/components/ui/waves";
import { sendPending } from "@/features/sync/send-queue";
import { guideUrl, subscribePackGuides, voicePhrases } from "@/config/voice";
import { db } from "@/lib/db/database";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

type Phase =
  | { name: "ready" }
  | { name: "recording" }
  /** The take only counts for the mission it answers. */
  | { name: "review"; take: Take; missionId: string }
  | { name: "error"; message: string };

const micMessages = {
  denied: "Le téléphone n'entend pas votre voix. Autorisez le micro dans les réglages, puis réessayez.",
  unavailable: "Le micro ne marche pas sur ce téléphone. Essayez avec un autre téléphone.",
} as const;

/** Shown while the missions are read from the phone or downloaded, and before the address is read. */
function MissionsLoading() {
  return (
    <PageShell>
      <AppHeader />
      <main className="flex flex-1 flex-col items-center justify-center gap-md web:my-auto web:flex-none">
        <span className="text-primary motion-safe:animate-pulse-ring">
          <LargeIcon>
            <MicIcon />
          </LargeIcon>
        </span>
        <p role="status" className="text-center text-hint text-muted">
          Chargement des missions…
        </p>
      </main>
    </PageShell>
  );
}

/** The view is read from the address: the static page needs a Suspense boundary around it. */
export default function MissionPage() {
  return (
    <Suspense fallback={<MissionsLoading />}>
      <MissionScreen />
    </Suspense>
  );
}

/**
 * Mission screen (SIM-05 to SIM-08): picture and instruction, one microphone button, listen back, keep or retry.
 * Arrows skip to the next mission or go back to the previous one; a second view lists the missions (D89).
 */
function MissionScreen() {
  const router = useRouter();
  const voice = useScreenVoice();
  const language = useStoredLanguage();
  const { status, mission, missions, done, next, step, open, reload } = useMissions(language);
  // Once the person used the list during the visit, a kept mission leads back to it; otherwise the next mission
  // follows, as before the list existed: no extra step for the person who only speaks.
  const { view, listUsed, openList, closeList, showTileItem } = useListNavigation("/mission");
  const typed = useTypedInput();
  const lastRecording = useLastRecording();
  const keptToday = useRecordingsToday();
  const [lastPhase, setPhase] = useState<Phase>({ name: "ready" });
  // A take waiting for "Garder" or "Refaire" is not shown on another mission (language changed meanwhile).
  const phase: Phase =
    lastPhase.name === "review" && lastPhase.missionId !== mission?.id ? { name: "ready" } : lastPhase;
  // True while the browser is asked for the microphone: the explanation is shown meanwhile.
  const [asking, setAsking] = useState(false);
  // Set from the tap on "Parler" until the recording ends or the microphone is refused: a second tap must not record twice.
  const request = useRef<AbortController | null>(null);
  const recorder = useRef<{ stop: () => void } | null>(null);
  const take = phase.name === "review" ? phase.take : null;
  // Object address of the take waiting for "Garder" or "Refaire", and whether the speaker button is playing it.
  const takeUrl = useRef<string | null>(null);
  const [replaying, setReplaying] = useState(false);
  const replayId = useRef(0);
  // True from the tap on "Garder" until the next mission: a second tap must not keep the mission twice.
  const keeping = useRef(false);
  // A voice the API refused because the mission was already done is nothing to show or redo.
  const shownRecording = lastRecording?.missionAlreadyDone ? null : lastRecording;
  // Spoken instruction of the language, for a mission without its own audio. It may arrive after the mission.
  const instructionGuide = useSyncExternalStore(
    subscribePackGuides,
    () => (language ? guideUrl("mission-instruction", language) : null),
    () => null,
  );

  useEffect(() => {
    // undefined means not known yet (hydration): only a real "none" leads back to the language.
    if (language === null) router.replace("/langue");
  }, [language, router]);

  // Screen left while the microphone is asked for or open: it is closed and that recording is dropped (the state
  // outlives the screen, so reset it). A take waiting for "Garder" or "Refaire" stays.
  useLayoutEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
      setAsking(false);
      setPhase((left) => (left.name === "recording" ? { name: "ready" } : left));
    },
    [],
  );

  // The list replaces the mission: a recording still running (back button of the phone) is dropped, as when the
  // screen is left. A take waiting for "Garder" or "Refaire" stays with its mission.
  useLayoutEffect(() => {
    if (view === "list") return;
    return () => {
      request.current?.abort();
      request.current = null;
      setAsking(false);
      setPhase((left) => (left.name === "recording" ? { name: "ready" } : left));
    };
  }, [view]);

  // The sounds below are keyed on the language id: a fresh list from the api (back online) replaces the language
  // object but must not say them again. Read right before each sound: null while the microphone is asked for or
  // records, so no guide or instruction ever ends up in a voice.
  const languageId = language?.id;
  const languageToSpeak = useEffectEvent(() => (request.current ? null : (language ?? null)));

  // Say the instruction when a mission appears, unless it comes back with a take to listen to. The list is silent
  // (D60): the instruction is said when a mission is opened from it.
  const hasTake = useEffectEvent(() => take !== null);
  const showsMission = view === "item";
  useEffect(() => {
    let cancelled = false;
    if (languageId && mission && showsMission && !hasTake()) {
      void (async () => {
        // Without its own audio, the mission is said with the guide of the language, which may still be on its way.
        if (!mission.audioUrl) await ensureLanguageGuides(languageId);
        // Microphone tapped, mission kept or screen left meanwhile: nothing is said.
        const spoken = languageToSpeak();
        if (cancelled || !spoken || hasTake() || !voice.isAlive()) return;
        await sayMission(mission, spoken, voice.auto);
      })();
    }
    return () => {
      cancelled = true;
      voice.stop();
    };
  }, [languageId, mission, showsMission, voice]);

  useEffect(() => {
    if (status !== "empty" || !languageId) return;
    // The guide of the language, when it has one.
    const spoken = languageToSpeak();
    if (spoken) void voice.auto.speak("no-mission", spoken);
  }, [status, voice, languageId]);

  // Play the recording back, then ask to keep or retry (SIM-07).
  useEffect(() => {
    if (!take || !languageId) return;
    const url = URL.createObjectURL(take.blob);
    takeUrl.current = url;
    let cancelled = false;
    void (async () => {
      let spoken = languageToSpeak();
      if (!spoken || (await voice.auto.speak("listen-to-your-voice", spoken)) === "cancelled" || cancelled) return;
      // The person's own voice: heard back even without guidance.
      if ((await voice.manual.playAudioUrl(url)) === "cancelled" || cancelled) return;
      spoken = languageToSpeak();
      if (spoken) await voice.auto.speak("keep-or-retry", spoken);
    })();
    return () => {
      cancelled = true;
      voice.stop();
      takeUrl.current = null;
      setReplaying(false);
      URL.revokeObjectURL(url);
    };
  }, [take, languageId, voice]);

  // Computer keyboard: Space or Enter starts and stops the recording (not while a button has the focus).
  const toggleWithKey = useEffectEvent((event: KeyboardEvent) => {
    if ((event.key !== " " && event.key !== "Enter") || event.repeat) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea, select")) return;
    if (!mission || !showsMission) return;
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

  // No language: being sent to the language choice.
  if (language === null) return null;

  if (!language || status === "loading") return <MissionsLoading />;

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
    if (!language || !mission || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    voice.stop();
    const finish = (finished: Take) => {
      if (request.current === controller) request.current = null;
      setPhase({ name: "review", take: finished, missionId: mission.id });
    };
    try {
      const started = await startRecording(finish, {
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
      request.current = null;
      const reason = error instanceof MicrophoneError ? error.reason : "unavailable";
      setPhase({ name: "error", message: micMessages[reason] });
    } finally {
      // Aborted: the screen was left and already reset, a newer request may be running.
      if (!controller.signal.aborted) setAsking(false);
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
      if (listUsed()) openList();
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

  // The speaker of the card: the same instruction as the automatic one. Never while the microphone is asked for or
  // open (it would end up in the voice).
  function replayMission() {
    if (mission && language && !request.current) void sayMission(mission, language, voice.manual);
  }

  // "Réécouter ma voix": plays the take waiting for "Garder" or "Refaire"; a second tap stops it.
  async function replay() {
    const url = takeUrl.current;
    if (!url) return;
    const id = ++replayId.current;
    if (replaying) {
      voice.stop();
      setReplaying(false);
      return;
    }
    setReplaying(true);
    await voice.manual.playAudioUrl(url);
    if (replayId.current === id) setReplaying(false);
  }

  function retry() {
    voice.stop();
    setPhase({ name: "ready" });
  }

  function openFromList(id: string) {
    open(id);
    showTileItem();
  }

  if (view === "list") {
    return (
      <PageShell width="wide">
        <AppHeader back={{ onClick: closeList }} title="Missions" />
        <main className="flex flex-col">
          <MissionList missions={missions} done={done} onOpen={openFromList} />
        </main>
      </PageShell>
    );
  }

  const recording = phase.name === "recording";
  const toRecord = missions.filter((item) => !done.has(item.id));

  return (
    <PageShell width="wide">
      <AppHeader />
      <main className="flex flex-1 flex-col gap-md web:grid web:grid-cols-2 web:content-center web:items-center web:gap-lg">
        {keptToday > 0 && (
          <p
            role="status"
            className="flex min-h-touch items-center justify-center gap-sm self-center rounded-pill bg-accent-soft px-md text-hint text-text web:col-span-2 web:justify-self-center"
          >
            <span className="flex shrink-0 text-accent-text">
              <MicIcon />
            </span>
            <span>
              <span className="font-bold">{keptToday}</span> {keptToday > 1 ? "voix gardées" : "voix gardée"} aujourd&apos;hui
            </span>
          </p>
        )}
        <MissionNav
          count={toRecord.length}
          position={toRecord.findIndex((item) => item.id === mission.id)}
          locked={recording || asking || phase.name === "review"}
          onStep={step}
          onList={openList}
        />
        <MissionCard
          mission={mission}
          onReplay={replayMission}
          canReplay={Boolean(mission.audioUrl || instructionGuide)}
        />
        <div className="flex flex-col gap-md max-web:mt-auto">
          {shownRecording && <SendStatus status={shownRecording.uploadStatus} />}
          <div className="flex flex-col items-center gap-md">
            {phase.name === "review" ? (
              <>
                <BigButton tone="success" shape="main" icon={<CheckIcon />} label="Garder" onClick={keep} />
                <BigButton
                  tone="light"
                  shape="wide"
                  icon={replaying ? <SoundBars /> : <SpeakerIcon />}
                  label="Réécouter ma voix"
                  onClick={() => void replay()}
                />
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
