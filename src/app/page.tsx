"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { LanguageIcon, PlayIcon, RetryIcon } from "@/components/ui/icons";
import { PageShell } from "@/components/ui/page-shell";
import { AppHeader } from "@/features/challenger/app-header";
import { nextRoute, useStoredLanguage } from "@/features/contributor/contributor";
import { MicrophoneError, requestMicrophoneAccess } from "@/features/recording/recorder";
import { languageColorAt, type LanguageColor } from "@/config/languages";
import { useLanguages } from "@/features/languages/languages";
import { voicePhrases } from "@/config/voice";
import { useScreenVoice } from "@/features/voice/use-screen-voice";
import { unlockSound } from "@/lib/voice/speak";
import { VoiceMotif } from "./voice-motif";

// Dot before each language name, in the color of its button on the language choice. Full class names for Tailwind.
const dotClasses: Record<LanguageColor, string> = {
  green: "bg-lang-green",
  yellow: "bg-lang-yellow",
  orange: "bg-lang-orange",
  leaf: "bg-lang-leaf",
};

const micMessages = {
  denied:
    "Le téléphone n'entend pas votre voix. Dans le navigateur, touchez le cadenas près de l'adresse, autorisez le micro, puis appuyez sur Réessayer.",
  unavailable: "Le micro ne marche pas sur ce téléphone. Essayez avec un autre téléphone.",
} as const;

/**
 * Start screen: one big button. The tap unlocks the sound, asks the
 * microphone permission when needed, then opens the mission when a session
 * exists (even after a refresh), or the language choice otherwise.
 */
export default function StartPage() {
  const router = useRouter();
  const voice = useScreenVoice();
  const language = useStoredLanguage();
  const { list: languages } = useLanguages();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // True while the browser is asked for the microphone: the explanation is shown meanwhile.
  const [asking, setAsking] = useState(false);
  // The start in progress, aborted when the screen is left: it must not navigate or show anything then.
  const request = useRef<AbortController | null>(null);

  // Next.js keeps the state of a page that was left: the button must work again on the next visit.
  useLayoutEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
      setBusy(false);
      setAsking(false);
      setProblem(null);
    },
    [],
  );

  async function start() {
    // Must run inside the tap: browsers block sound otherwise.
    unlockSound();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setProblem(null);
    try {
      await requestMicrophoneAccess(async () => {
        if (controller.signal.aborted) return;
        // Shown, and said when the language is known and has this audio, just before the browser asks (MOB-08).
        setAsking(true);
        if (language) await voice.auto.speak("allow-microphone", language);
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      const reason = error instanceof MicrophoneError ? error.reason : "unavailable";
      setProblem(micMessages[reason]);
      setAsking(false);
      setBusy(false);
      return;
    }
    if (controller.signal.aborted) return;
    setAsking(false);
    voice.stop();
    const route = await nextRoute();
    if (controller.signal.aborted) return;
    router.push(route);
  }

  return (
    <PageShell width="wide">
      <AppHeader />
      <main className="flex flex-1 flex-col items-center justify-center text-center">
        <VoiceMotif />
        <h1 className="mt-lg max-w-wide text-balance text-hero font-semibold text-text">
          {/* One line each on the web, balanced lines on phones. */}
          <span className="web:block">La voix de nos langues,</span>{" "}
          <span className="web:block">la mémoire de notre peuple.</span>
        </h1>
        {languages.length > 0 && (
          <ul className="mt-md flex flex-wrap items-center justify-center gap-x-lg gap-y-sm text-hint text-muted">
            {languages.map((item, index) => (
              <li key={item.id} className="flex items-center gap-sm">
                <span aria-hidden="true" className={`size-sm shrink-0 rounded-full ${dotClasses[languageColorAt(index)]}`} />
                {item.label}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-xl flex w-full flex-col items-center gap-sm web:gap-md">
          {asking && (
            <p role="status" className="max-w-form text-center text-hint text-muted">
              {voicePhrases["allow-microphone"]}
            </p>
          )}
          {problem && (
            <p role="alert" className="max-w-form text-center text-hint font-semibold text-error-text">
              {problem}
            </p>
          )}
          <BigButton
            tone="primary"
            shape="main"
            icon={problem ? <RetryIcon /> : <PlayIcon />}
            label={problem ? "Réessayer" : "Commencer"}
            onClick={start}
            disabled={busy}
          />
          {language && (
            <Link
              href="/langue"
              aria-label={`Langue : ${language.label}. Changer de langue`}
              className="flex min-h-touch flex-wrap items-center justify-center gap-x-sm px-md text-hint text-muted"
            >
              <LanguageIcon />
              <span>
                Langue : <strong className="font-semibold text-text">{language.label}</strong>
              </span>
              <span className="text-primary underline">Changer</span>
            </Link>
          )}
        </div>
      </main>
    </PageShell>
  );
}
