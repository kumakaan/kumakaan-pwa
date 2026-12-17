"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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

  async function start() {
    // Must run inside the tap: browsers block sound otherwise.
    unlockSound();
    setBusy(true);
    setProblem(null);
    try {
      await requestMicrophoneAccess(async () => {
        // Said just before the browser asks (MOB-08), in the language when it is known.
        if (language) await voice.auto.speak("allow-microphone", language);
        else await voice.auto.speakText(voicePhrases["allow-microphone"]);
      });
    } catch (error) {
      const reason = error instanceof MicrophoneError ? error.reason : "unavailable";
      const message = micMessages[reason];
      setProblem(message);
      setBusy(false);
      void voice.auto.speakText(message);
      return;
    }
    if (!voice.isAlive()) return;
    voice.stop();
    router.push(await nextRoute());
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
