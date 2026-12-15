"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { LanguageIcon, PlayIcon, RetryIcon } from "@/components/ui/icons";
import { BrandLogo } from "@/components/ui/brand-logo";
import { PageShell } from "@/components/ui/page-shell";
import { InstallButton } from "@/features/install/install-button";
import { AppHeader } from "@/features/challenger/app-header";
import { nextRoute, useStoredLanguage } from "@/features/contributor/contributor";
import { MicrophoneError, requestMicrophoneAccess } from "@/features/recording/recorder";
import { joinLanguageLabels } from "@/config/languages";
import { useLanguages } from "@/features/languages/languages";
import { voicePhrases } from "@/config/voice";
import { speak, speakText, stopSpeaking, unlockSound } from "@/lib/voice/speak";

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
  const language = useStoredLanguage();
  const { list: languages } = useLanguages();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function start() {
    // Must run inside the tap: browsers block sound otherwise.
    unlockSound();
    setBusy(true);
    setProblem(null);
    try {
      await requestMicrophoneAccess(async () => {
        // Said just before the browser asks (MOB-08), in the language when it is known.
        if (language) await speak("allow-microphone", language);
        else await speakText(voicePhrases["allow-microphone"]);
      });
    } catch (error) {
      const reason = error instanceof MicrophoneError ? error.reason : "unavailable";
      const message = micMessages[reason];
      setProblem(message);
      setBusy(false);
      void speakText(message);
      return;
    }
    stopSpeaking();
    router.push(await nextRoute());
  }

  return (
    <PageShell>
      <AppHeader hideBrand />
      <main className="flex flex-1 flex-col items-center justify-center gap-lg text-center web:mt-auto web:flex-none">
        <BrandLogo variant="full" />
        <h1 className="text-display font-bold">Prêtez votre voix</h1>
        <p className="max-w-form text-balance text-label font-semibold text-primary">
          La voix de nos langues, la mémoire de notre peuple.
        </p>
        <p className="text-hint text-muted">{joinLanguageLabels(languages)}</p>
        {language && (
          <Link
            href="/langue"
            className="flex min-h-touch items-center gap-sm rounded-control border-2 border-border-strong px-md text-hint font-semibold"
          >
            <LanguageIcon />
            Langue : {language.label}. Changer
          </Link>
        )}
      </main>
      <div className="flex w-full flex-col gap-md web:mx-auto web:mb-auto web:max-w-form">
        {problem ? (
          <>
            <p role="alert" className="text-center text-hint font-semibold text-error-text">
              {problem}
            </p>
            <BigButton
              tone="primary"
              shape="main"
              icon={<RetryIcon />}
              label="Réessayer"
              onClick={start}
              disabled={busy}
            />
          </>
        ) : (
          <BigButton
            tone="primary"
            shape="main"
            icon={<PlayIcon />}
            label="Commencer"
            onClick={start}
            disabled={busy}
          />
        )}
        <InstallButton />
      </div>
    </PageShell>
  );
}
