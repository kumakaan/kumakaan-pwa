"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { LanguageIcon, PlayIcon, RetryIcon } from "@/components/ui/icons";
import { BrandLogo } from "@/components/ui/brand-logo";
import { PageShell } from "@/components/ui/page-shell";
import { AppHeader } from "@/features/challenger/app-header";
import { nextRoute, useStoredLanguage } from "@/features/contributor/contributor";
import { MicrophoneError, requestMicrophoneAccess } from "@/features/recording/recorder";
import { joinLanguageLabels } from "@/config/languages";
import { useLanguages } from "@/features/languages/languages";
import { voicePhrases } from "@/config/voice";
import { useScreenVoice } from "@/features/voice/use-screen-voice";
import { unlockSound } from "@/lib/voice/speak";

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
    <PageShell>
      <AppHeader hideBrand />
      <main className="flex flex-1 flex-col items-center justify-center gap-lg text-center web:my-auto web:flex-none">
        <BrandLogo variant="full" />
        <h1 className="max-w-form text-balance text-title font-bold text-text">
          La voix de nos langues, la mémoire de notre peuple.
        </h1>
        {languages.length > 0 && <p className="text-hint text-muted">{joinLanguageLabels(languages)}</p>}
        <div className="flex w-full flex-col gap-md web:max-w-form">
          {asking && (
            <p role="status" className="text-center text-hint text-muted">
              {voicePhrases["allow-microphone"]}
            </p>
          )}
          {problem && (
            <p role="alert" className="text-center text-hint font-semibold text-error-text">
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
        </div>
        {language && (
          <Link
            href="/langue"
            className="flex min-h-touch items-center gap-sm px-md text-hint font-semibold text-primary underline"
          >
            <LanguageIcon />
            <span>
              Langue : <strong className="font-bold text-text">{language.label}</strong>. Changer
            </span>
          </Link>
        )}
      </main>
    </PageShell>
  );
}
