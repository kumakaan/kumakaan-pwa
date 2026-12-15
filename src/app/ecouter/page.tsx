"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { RetryIcon, SpeakerIcon, ThumbDownIcon, ThumbUpIcon } from "@/components/ui/icons";
import { useStoredLanguage } from "@/features/contributor/contributor";
import {
  downloadVoice,
  giveVerdict,
  loadVoicesToJudge,
  type VoiceToJudge,
} from "@/features/validation/validation";
import { voicePhrases } from "@/config/voice";
import { playAudioUrl, speak, stopSpeaking } from "@/lib/voice/speak";

type Phase = "loading" | "offline" | "none" | "judging" | "done";

/** Link back to the mission screen. */
function BackLink() {
  return (
    <Link href="/mission" className="flex min-h-touch items-center rounded-control px-md text-hint font-bold text-muted">
      Retour
    </Link>
  );
}

/** Listen and judge screen (SIM-09): hear someone else's voice, answer with two big thumbs. */
export default function ListenPage() {
  const router = useRouter();
  const language = useStoredLanguage();
  const [phase, setPhase] = useState<Phase>("loading");
  const [voices, setVoices] = useState<VoiceToJudge[]>([]);
  const [index, setIndex] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  // Object url of the voice being judged, null while it downloads.
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const heard = useRef(0);
  const introSaid = useRef(false);
  const languageRef = useRef(language);
  const busy = useRef(false);

  useEffect(() => {
    // undefined means not known yet (hydration): only a real "none" leads back to the language.
    if (language === null) router.replace("/langue");
  }, [language, router]);

  const languageId = language?.id;

  // Load the list of voices to judge.
  useEffect(() => {
    if (!languageId) return;
    let cancelled = false;
    void (async () => {
      const list = await loadVoicesToJudge();
      if (cancelled) return;
      heard.current = 0;
      setIndex(0);
      setVoices(list.status === "ready" ? list.voices : []);
      setPhase(list.status === "offline" ? "offline" : list.voices.length === 0 ? "none" : "judging");
    })();
    return () => {
      cancelled = true;
    };
  }, [languageId, reloadKey]);

  // The next voice, or the end of the list. A list where no voice could be heard counts as a cut.
  const goNext = useCallback(
    (from: number) => {
      if (from + 1 < voices.length) setIndex(from + 1);
      else setPhase(heard.current > 0 ? "done" : "offline");
    },
    [voices.length],
  );

  const current = phase === "judging" ? voices[index] : undefined;

  // Download the voice and play it by itself, then say the question once.
  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    const spoken = languageRef.current;
    if (!current || !spoken) return;
    let cancelled = false;
    let url: string | null = null;
    void (async () => {
      url = await downloadVoice(current);
      if (cancelled) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      // This voice cannot be downloaded: go on with the next one.
      if (!url) {
        goNext(index);
        return;
      }
      heard.current += 1;
      setAudioUrl(url);
      await playAudioUrl(url);
      if (cancelled || introSaid.current) return;
      introSaid.current = true;
      await speak("judge-voice", spoken);
    })();
    return () => {
      cancelled = true;
      setAudioUrl(null);
      stopSpeaking();
      if (url) URL.revokeObjectURL(url);
    };
  }, [current, index, goNext]);

  // Say the end phrases out loud.
  useEffect(() => {
    if (!language) return;
    if (phase === "none") void speak("judge-none", language);
    if (phase === "done") void speak("judge-thanks", language);
    if (phase === "offline") void speak("judge-offline", language);
    return stopSpeaking;
  }, [phase, language]);

  async function judge(approved: boolean) {
    if (!current || busy.current) return;
    busy.current = true;
    stopSpeaking();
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

  if (!language || phase === "loading") return null;

  if (phase === "judging") {
    return (
      <main className="mx-auto flex w-full max-w-content flex-1 flex-col items-center gap-md p-md">
        <header className="flex w-full items-center justify-between gap-sm">
          <BackLink />
          <p className="text-hint font-bold text-muted" aria-label={`Voix ${index + 1} sur ${voices.length}`}>
            {index + 1} sur {voices.length}
          </p>
        </header>
        <div className="flex flex-1 flex-col justify-center gap-md self-stretch">
          <div className="grid w-full grid-cols-2 gap-md">
            <BigButton
              tone="success"
              shape="wide"
              icon={<ThumbUpIcon />}
              label="Oui"
              disabled={!audioUrl}
              onClick={() => void judge(true)}
            />
            <BigButton
              tone="danger"
              shape="wide"
              icon={<ThumbDownIcon />}
              label="Non"
              disabled={!audioUrl}
              onClick={() => void judge(false)}
            />
          </div>
          <button
            type="button"
            disabled={!audioUrl}
            onClick={() => audioUrl && void playAudioUrl(audioUrl)}
            className="flex min-h-touch items-center justify-center gap-sm self-center rounded-control px-md text-hint font-bold"
          >
            <SpeakerIcon />
            Réécouter la voix
          </button>
        </div>
      </main>
    );
  }

  const message =
    phase === "offline"
      ? voicePhrases["judge-offline"]
      : phase === "done"
        ? voicePhrases["judge-thanks"]
        : voicePhrases["judge-none"];

  return (
    <main className="mx-auto flex w-full max-w-content flex-1 flex-col gap-md p-md">
      <header className="flex w-full items-center">
        <BackLink />
      </header>
      <div className="flex flex-1 flex-col justify-center gap-md">
        <p role={phase === "offline" ? "alert" : "status"} className="text-center text-hint">
          {message}
        </p>
        {phase === "offline" && (
          <BigButton tone="primary" shape="wide" icon={<RetryIcon />} label="Réessayer" onClick={again} />
        )}
        {phase === "done" && (
          <BigButton tone="primary" shape="wide" icon={<RetryIcon />} label="Encore" onClick={again} />
        )}
      </div>
    </main>
  );
}
