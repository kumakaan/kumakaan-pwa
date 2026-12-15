"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { PlayIcon, RetryIcon } from "@/components/ui/icons";
import { HeroWaves } from "@/components/ui/waves";
import { AppHeader } from "@/features/challenger/app-header";
import { nextRoute, useStoredLanguage } from "@/features/contributor/contributor";
import { MicrophoneError, requestMicrophoneAccess } from "@/features/recording/recorder";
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
    <div className="mx-auto flex w-full max-w-content flex-1 flex-col gap-lg px-md pb-lg pt-md">
      <AppHeader />
      <main className="flex flex-1 flex-col items-center justify-center gap-lg text-center">
        <HeroWaves />
        <h1 className="text-display font-bold">Prêtez votre voix</h1>
        <p className="flex flex-col gap-xs text-hint text-muted">
          <span className="font-bold text-text">Koumakaan</span>
          Pular, soussou, malinké
        </p>
      </main>
      <div className="flex flex-col gap-md">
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
      </div>
    </div>
  );
}
