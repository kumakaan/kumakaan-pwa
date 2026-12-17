"use client";

import { useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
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
import { ItemNav } from "@/features/navigation/item-nav";
import { useListNavigation } from "@/features/navigation/list-view";
import type { VoiceResult } from "@/lib/voice/speak";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { useVoicesToJudge } from "@/features/validation/use-voices-to-judge";
import { createVoiceDownloads, giveVerdict } from "@/features/validation/validation";
import { VoiceList } from "@/features/validation/voice-list";
import { voicePhrases } from "@/config/voice";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

const navLabels = {
  nav: "Voix à écouter",
  previous: "Voix précédente",
  next: "Voix suivante",
  list: "Liste des voix",
};

/** Shown while the voices are loaded, and before the address is read. */
function VoicesLoading() {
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

/** The view is read from the address: the static page needs a Suspense boundary around it. */
export default function ListenPage() {
  return (
    <Suspense fallback={<VoicesLoading />}>
      <ListenScreen />
    </Suspense>
  );
}

/**
 * Listen and judge screen (SIM-09): hear someone else's voice, answer with two big thumbs. Arrows skip to the next
 * voice or go back to the previous one; a second view lists the voices to judge (E1, same model as the missions).
 */
function ListenScreen() {
  const router = useRouter();
  const voice = useScreenVoice();
  const language = useStoredLanguage();
  const { mode } = useChallengerProfile();
  const languageId = language?.id;
  const signedIn = mode === "challenger";
  const { status, current, unavailable, following, voices, judged, left, step, open, markJudged, markFailed, reload } =
    useVoicesToJudge(signedIn ? languageId : undefined);
  // Once the person used the list during the visit, a verdict leads back to it; otherwise the next voice follows,
  // as before the list existed.
  const { view, listUsed, openList, closeList, showTileItem } = useListNavigation("/ecouter");
  const phase = status === "ready" ? "judging" : status;
  const showsVoice = view === "item";
  // Object url of the voice being judged, null while it downloads.
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [downloads] = useState(createVoiceDownloads);
  const introSaid = useRef(false);
  const languageRef = useRef(language);
  // True from the tap on "Oui" or "Non" until the verdict is written: no second verdict, no move meanwhile.
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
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

  // Listening is for signed-in people only: the others go where they can sign in. Stale local mode: the API says
  // this phone has no account, so go and sign in too.
  useEffect(() => {
    if (mode === "simple" || status === "account-required") router.replace("/challenger");
  }, [mode, status, router]);

  // Screen left: the voices downloaded are not needed any more.
  useEffect(() => () => downloads.releaseAll(), [downloads]);

  // Another voice on screen: the one before is released (it is downloaded again if the person comes back to it).
  const currentId = current?.id;
  useEffect(
    () => () => {
      if (currentId) downloads.release(currentId);
    },
    [currentId, downloads],
  );

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  // Download the voice and play it by itself, then say the question once. Silent for a person with an account
  // (D60): the voice plays on a tap. Another voice or the list stops the sound.
  useEffect(() => {
    const spoken = languageRef.current;
    if (!current || unavailable || !showsVoice || !spoken) return;
    let cancelled = false;
    void (async () => {
      const url = await downloads.get(current);
      if (cancelled) return;
      // This voice cannot be downloaded: the next one follows, or this one stays when the person picked it.
      if (!url) {
        markFailed(current.id);
        return;
      }
      setAudioUrl(url);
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
    };
  }, [current, unavailable, showsVoice, markFailed, voice, listen, downloads]);

  // While a voice is judged, the next one (only one) is fetched ahead.
  useEffect(() => {
    if (audioUrl && following) void downloads.get(following);
  }, [audioUrl, following, downloads]);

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
    if (!current || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    voice.stop();
    try {
      await giveVerdict(current.id, approved);
      markJudged(current.id);
      if (listUsed()) openList();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function again() {
    downloads.releaseAll();
    reload();
  }

  function openFromList(id: string) {
    open(id);
    showTileItem();
  }

  // Being sent to another screen.
  if (language === null || mode === "simple" || phase === "account-required") return null;

  if (!signedIn || !language || phase === "loading") return <VoicesLoading />;

  // The list stays usable while the voices left cannot be downloaded: a tap tries a voice again.
  if (view === "list" && voices.length > 0 && (phase === "judging" || phase === "offline")) {
    return (
      <PageShell width="wide">
        <AppHeader back={{ onClick: closeList }} title="Voix" />
        <main className="flex flex-col">
          <VoiceList voices={voices} judged={judged} onOpen={openFromList} />
        </main>
      </PageShell>
    );
  }

  if (phase === "judging" && current && showsVoice) {
    const mission = current.mission;
    const nav = (
      <ItemNav
        labels={navLabels}
        count={left.length}
        position={left.findIndex((item) => item.id === current.id)}
        locked={busy}
        onStep={step}
        onList={openList}
      />
    );
    const mainClasses = `flex flex-1 flex-col gap-md ${
      mission
        ? "web:grid web:grid-cols-2 web:content-center web:items-center web:gap-lg"
        : "web:mx-auto web:w-full web:max-w-form web:justify-center"
    }`;

    // Picked in the list but not downloaded: the person stays on this voice, with nothing to judge yet.
    if (unavailable) {
      return (
        <PageShell width={mission ? "wide" : undefined}>
          <AppHeader />
          {nav}
          <main className={mainClasses}>
            {mission && <MissionCard mission={mission} />}
            <div className="flex flex-col gap-md max-web:flex-1">
              <p role="alert" className="text-center text-hint font-semibold text-error-text max-web:my-auto">
                {voicePhrases["judge-offline"]}
              </p>
              <BigButton
                tone="primary"
                shape="main"
                icon={<RetryIcon />}
                label="Réessayer"
                onClick={() => open(current.id)}
              />
            </div>
          </main>
        </PageShell>
      );
    }

    return (
      <PageShell width={mission ? "wide" : undefined}>
        <AppHeader />
        {nav}
        <main className={mainClasses}>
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
                disabled={!audioUrl || busy}
                onClick={() => void judge(false)}
              />
              <BigButton
                tone="success"
                shape="choice"
                icon={<ThumbUpIcon />}
                label="Oui"
                disabled={!audioUrl || busy}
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
