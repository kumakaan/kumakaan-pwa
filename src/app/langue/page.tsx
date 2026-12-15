"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";
import { languageColorAt, type LanguageColor } from "@/config/languages";
import { voicePhrases } from "@/config/voice";
import { PageShell } from "@/components/ui/page-shell";
import { SpeakerIcon } from "@/components/ui/icons";
import { SoundBars } from "@/components/ui/waves";
import { AppHeader } from "@/features/challenger/app-header";
import {
  changeLanguage,
  readSession,
  useLanguageGone,
  storeLanguage,
} from "@/features/contributor/contributor";
import { useLanguages } from "@/features/languages/languages";
import { speak, speakText, stopSpeaking } from "@/lib/voice/speak";

// Full class names, so Tailwind finds them in the source.
const languageClasses: Record<LanguageColor, string> = {
  green: "bg-lang-green text-on-lang-green",
  yellow: "bg-lang-yellow text-on-lang-yellow",
  orange: "bg-lang-orange text-on-lang-orange",
  leaf: "bg-lang-leaf text-on-lang-leaf",
};

/** How long each button stays lit while it says its name. */
const litDurationMs = 2_000;

/** Home screen (SIM-01): buttons light up in turn and say their name, a tap picks the language. */
export default function Home() {
  const router = useRouter();
  const { list: languages } = useLanguages();
  const [litIndex, setLitIndex] = useState(0);
  const languageGone = useLanguageGone();
  const [warningSaid, setWarningSaid] = useState(false);
  const lit = languages[litIndex % languages.length];

  useEffect(() => {
    const timer = setInterval(() => {
      setLitIndex((index) => (index + 1) % languages.length);
    }, litDurationMs);
    return () => clearInterval(timer);
  }, [languages.length]);

  // The language kept on the phone is no longer offered: say it, then the names go on.
  useEffect(() => {
    if (!languageGone) return;
    let cancelled = false;
    void speakText(voicePhrases["language-gone"]).then(() => {
      if (!cancelled) setWarningSaid(true);
    });
    return () => {
      cancelled = true;
    };
  }, [languageGone]);

  // Keyed on the id: a fresh list from the api replaces the objects but must not repeat the name.
  const sayLitName = useEffectEvent(() => {
    void speak("language-name", lit, lit.spokenName);
  });
  useEffect(() => {
    if (languageGone && !warningSaid) return;
    sayLitName();
  }, [lit.id, languageGone, warningSaid]);

  useEffect(() => stopSpeaking, []);

  async function choose(index: number) {
    const language = languages[index];
    stopSpeaking();
    // A person who already has a session keeps it: only the language changes.
    if (readSession()) {
      await changeLanguage(language.id);
      router.push("/mission");
      return;
    }
    storeLanguage(language.id);
    router.push("/consentement");
  }

  return (
    <PageShell width="wide">
      <AppHeader />

      <main className="flex flex-1 flex-col justify-center gap-md web:justify-start web:pt-lg">
        {languageGone ? (
          <p role="status" className="text-center text-hint">
            {voicePhrases["language-gone"]}
          </p>
        ) : null}
        <h1 className="text-title font-bold">Choisissez votre langue</h1>
        <ul className="grid grid-cols-1 gap-md web:grid-cols-2">
          {languages.map((language, index) => (
            <li key={language.id}>
              <button
                type="button"
                onClick={() => void choose(index)}
                className={`flex h-language w-full items-center justify-between gap-md rounded-action px-md text-title font-bold ${languageClasses[languageColorAt(index)]} ${
                  index === litIndex ? "outline-solid outline-4 outline-offset-2 outline-focus" : ""
                }`}
              >
                {language.label}
                {index === litIndex ? <SoundBars /> : <SpeakerIcon />}
              </button>
            </li>
          ))}
        </ul>
      </main>
    </PageShell>
  );
}
