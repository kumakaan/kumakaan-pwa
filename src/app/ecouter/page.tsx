"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import {
  CheckIcon,
  EarIcon,
  LargeIcon,
  MicIcon,
  PlayIcon,
  RetryIcon,
  ThumbDownIcon,
  ThumbUpIcon,
} from "@/components/ui/icons";
import { SoundBars } from "@/components/ui/waves";
import { PageShell } from "@/components/ui/page-shell";
import { AppHeader } from "@/features/challenger/app-header";
import { useChallengerProfile } from "@/features/challenger/challenger";
import { MissionCard } from "@/features/missions/mission-card";
import type { VoiceResult } from "@/lib/voice/speak";
import { useStoredLanguage } from "@/features/contributor/contributor";
import {
  createVoiceDownloads,
  giveVerdict,
  loadVoicesToJudge,
  type VoiceToJudge,
} from "@/features/validation/validation";
import { voicePhrases } from "@/config/voice";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

type Phase = "loading" | "offline" | "none" | "judging" | "done";

/** Listen and judge screen (SIM-09): hear someone else's voice, answer with two big thumbs. */
export default function ListenPage() {
  const router = useRouter();
  const voice = useScreenVoice();
  const language = useStoredLanguage();
  const { mode } = useChallengerProfile();
  const [phase, setPhase] = useState<Phase>("loading");
  const [voices, setVoices] = useState<VoiceToJudge[]>([]);
  const [index, setIndex] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  // Object url of the voice being judged, null while it downloads.
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [downloads] = useState(createVoiceDownloads);
  const heard = useRef(0);
  const introSaid = useRef(false);
  const languageRef = useRef(language);
  const busy = useRef(false);
  // True only while a sound is really playing: drives the sound bars.
  const [playing, setPlaying] = useState(false);
  const playToken = useRef(0);

  /** Runs a sound and keeps `playing` true until it ends, is stopped or fails; a newer sound takes over. */
  const listen = useCallback(async (run: () => Promise<VoiceResult | void>) => {
    const token = ++playToken.current;
    setPlaying(true);
    const result = await run();
    if (token === playToken.current) setPlaying(false);
    return result;
  }, []);

  useEffect(() => {
    // undefined means not known yet (hydration): only a real "none" leads back to the language.
    if (language === null) router.replace("/langue");
  }, [language, router]);

  // Listening is for signed-in people only: the others go where they can sign in.
  useEffect(() => {
    if (mode === "simple") router.replace("/challenger");
  }, [mode, router]);

  // Next.js keeps the state of a page that was left: the next visit asks for a new list, so it must not
  // download again a voice of the old one meanwhile.
  useLayoutEffect(() => () => setPhase("loading"), []);

  const languageId = language?.id;
  const signedIn = mode === "challenger";

  // Load the list of voices to judge.
  useEffect(() => {
    if (!languageId || !signedIn) return;
    let cancelled = false;
    void (async () => {
      const list = await loadVoicesToJudge();
      if (cancelled) return;
      // Stale local mode: the API says this phone has no account, so go and sign in.
      if (list.status === "account-required") {
        router.replace("/challenger");
        return;
      }
      heard.current = 0;
      setIndex(0);
      setVoices(list.status === "ready" ? list.voices : []);
      setPhase(list.status === "offline" ? "offline" : list.voices.length === 0 ? "none" : "judging");
    })();
    return () => {
      cancelled = true;
    };
  }, [languageId, signedIn, reloadKey, router]);

  // The next voice, or the end of the list. A list where no voice could be heard counts as a cut.
  const goNext = useCallback(
    (from: number) => {
      if (from + 1 < voices.length) setIndex(from + 1);
      else setPhase(heard.current > 0 ? "done" : "offline");
    },
    [voices.length],
  );

  const current = phase === "judging" ? voices[index] : undefined;
  const following = phase === "judging" ? voices[index + 1] : undefined;

  // List replaced or screen left: the voice fetched ahead is not needed any more.
  useEffect(() => () => downloads.releaseAll(), [voices, downloads]);

  // Download the voice and play it by itself, then say the question once.
  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    const spoken = languageRef.current;
    if (!current || !spoken) return;
    let cancelled = false;
    void (async () => {
      const url = await downloads.get(current);
      if (cancelled) return;
      // This voice cannot be downloaded: go on with the next one.
      if (!url) {
        goNext(index);
        return;
      }
      heard.current += 1;
      setAudioUrl(url);
      // While this voice is judged, the next one (only one) is fetched ahead.
      if (following) void downloads.get(following);
      if ((await listen(() => voice.auto.playAudioUrl(url))) === "cancelled" || cancelled || introSaid.current) return;
      introSaid.current = true;
      await voice.auto.speak("judge-voice", spoken);
    })();
    return () => {
      cancelled = true;
      setAudioUrl(null);
      playToken.current += 1;
      setPlaying(false);
      voice.stop();
      downloads.release(current.id);
    };
  }, [current, following, index, goNext, voice, listen, downloads]);

  // Say the end phrases out loud. Keyed on the language id: a fresh list from the api must not say them again.
  useEffect(() => {
    const spoken = languageRef.current;
    if (!languageId || !spoken) return;
    if (phase === "none") void voice.auto.speak("judge-none", spoken);
    if (phase === "done") void voice.auto.speak("judge-thanks", spoken);
    if (phase === "offline") void voice.auto.speak("judge-offline", spoken);
    return voice.stop;
  }, [phase, languageId, voice]);

  async function judge(approved: boolean) {
    if (!current || busy.current) return;
    busy.current = true;
    voice.stop();
    try {
      await giveVerdict(current.id, approved);
      goNext(index);
    } finally {
      busy.current = false;
    }
  }

  function again() {
    setPhase("loading");
    setReloadKey((key) => key + 1);
  }

  // Being sent to another screen.
  if (language === null || mode === "simple") return null;

  if (!signedIn || !language || phase === "loading") {
    return (
      <PageShell>
        <AppHeader />
        <main className="flex flex-1 flex-col items-center justify-center gap-md web:my-auto web:flex-none">
          <span className="text-primary motion-safe:animate-pulse-ring">
            <LargeIcon>
              <EarIcon />
            </LargeIcon>
          </span>
          <p role="status" className="text-center text-hint text-muted">
            Chargement des voix…
          </p>
        </main>
      </PageShell>
    );
  }

  if (phase === "judging") {
    const mission = current?.mission ?? null;
    return (
      <PageShell width={mission ? "wide" : undefined}>
        <AppHeader />
        <div
          role="progressbar"
          aria-label={`Voix ${index + 1} sur ${voices.length}`}
          aria-valuemin={0}
          aria-valuemax={voices.length}
          aria-valuenow={index + 1}
          className="h-sm w-full overflow-hidden rounded-pill bg-track"
        >
          <div
            className="kk-progress-fill h-full rounded-pill bg-accent"
            style={{ width: `${((index + 1) / voices.length) * 100}%` }}
          />
        </div>
        <main
          className={`flex flex-1 flex-col gap-md ${
            mission
              ? "web:grid web:grid-cols-2 web:content-center web:items-center web:gap-lg"
              : "web:mx-auto web:w-full web:max-w-form web:justify-center"
          }`}
        >
          {mission && (
            <MissionCard mission={mission} />
          )}
          <div className="flex flex-col gap-md max-web:flex-1">
            <section
              // With a mission picture above, the phone gets a compact row so Oui / Non stay on screen.
              className={`flex flex-col items-center gap-md rounded-card border border-border bg-background p-lg ${
                mission ? "max-web:flex-row max-web:justify-center max-web:p-md" : ""
              }`}
            >
              <button
                type="button"
                disabled={!audioUrl}
                aria-label="Réécouter la voix"
                onClick={() => audioUrl && void listen(() => voice.manual.playAudioUrl(audioUrl))}
                className={`flex size-mic items-center justify-center rounded-card bg-primary text-on-primary disabled:opacity-60 ${mission ? "max-web:size-key" : ""}`}
              >
                <LargeIcon>
                  <PlayIcon />
                </LargeIcon>
              </button>
              <span className="text-active">
                <SoundBars active={playing} />
              </span>
            </section>
            <h1 className="text-center text-title font-bold">{voicePhrases["judge-voice"]}</h1>
            <div className="grid w-full grid-cols-2 gap-md max-web:mt-auto">
              <BigButton
                tone="danger"
                shape="choice"
                icon={<ThumbDownIcon />}
                label="Non"
                disabled={!audioUrl}
                onClick={() => void judge(false)}
              />
              <BigButton
                tone="success"
                shape="choice"
                icon={<ThumbUpIcon />}
                label="Oui"
                disabled={!audioUrl}
                onClick={() => void judge(true)}
              />
            </div>
          </div>
        </main>
      </PageShell>
    );
  }

  const message =
    phase === "offline"
      ? voicePhrases["judge-offline"]
      : phase === "done"
        ? voicePhrases["judge-thanks"]
        : voicePhrases["judge-none"];

  return (
    <PageShell>
      <AppHeader />
      <div className="flex flex-1 flex-col gap-lg web:my-auto web:flex-none">
      <main className="flex flex-1 flex-col items-center justify-center gap-md text-center web:flex-none">
        {phase === "done" && (
          <>
            <span className="flex size-mic items-center justify-center rounded-card bg-success text-on-success motion-safe:animate-pop">
              <LargeIcon>
                <CheckIcon />
              </LargeIcon>
            </span>
            <h1 className="text-display font-bold">Merci !</h1>
          </>
        )}
        <p
          role={phase === "offline" ? "alert" : "status"}
          className={`text-hint ${phase === "offline" ? "font-semibold text-error-text" : ""}`}
        >
          {message}
        </p>
      </main>
      <div className="flex flex-col gap-md">
        {phase === "offline" && (
          <BigButton tone="primary" shape="main" icon={<RetryIcon />} label="Réessayer" onClick={again} />
        )}
        {phase === "done" && (
          <>
            <BigButton tone="primary" shape="main" icon={<RetryIcon />} label="Encore" onClick={again} />
            <BigButton
              tone="light"
              shape="wide"
              icon={<MicIcon />}
              label="Enregistrer"
              onClick={() => router.push("/mission")}
            />
          </>
        )}
        {phase === "none" && (
          <BigButton
            tone="primary"
            shape="main"
            icon={<MicIcon />}
            label="Enregistrer"
            onClick={() => router.push("/mission")}
          />
        )}
      </div>
      </div>
    </PageShell>
  );
}
