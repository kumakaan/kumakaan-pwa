"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { PlayIcon, RetryIcon } from "@/components/ui/icons";
import { hasLanguageAndConsent, useStoredLanguage } from "@/features/contributor/contributor";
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
 * microphone permission when needed, then opens the language choice (or the
 * mission when the language and consent are already saved).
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
    router.push((await hasLanguageAndConsent()) ? "/mission" : "/langue");
  }

  return (
    <main className="mx-auto flex w-full max-w-content flex-1 flex-col justify-center gap-md p-md">
      {problem ? (
        <>
          <p role="alert" className="text-center text-hint">
            {problem}
          </p>
          <BigButton
            tone="primary"
            shape="wide"
            icon={<RetryIcon />}
            label="Réessayer"
            onClick={start}
            disabled={busy}
          />
        </>
      ) : (
        <BigButton
          tone="primary"
          shape="wide"
          icon={<PlayIcon />}
          label="Commencer"
          onClick={start}
          disabled={busy}
        />
      )}
    </main>
  );
}
