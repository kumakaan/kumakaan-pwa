"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StarIcon } from "@/components/ui/icons";
import { languages, type LanguageColor } from "@/config/languages";
import { changeLanguage, readSession, storeLanguage } from "@/features/contributor/contributor";
import { speak, stopSpeaking } from "@/lib/voice/speak";

// Full class names, so Tailwind finds them in the source.
const languageClasses: Record<LanguageColor, string> = {
  pular: "bg-pular text-on-pular",
  soussou: "bg-soussou text-on-soussou",
  malinke: "bg-malinke text-on-malinke",
};

/** How long each button stays lit while it says its name. */
const litDurationMs = 2_000;

/** Home screen (SIM-01): buttons light up in turn and say their name, a tap picks the language. */
export default function Home() {
  const router = useRouter();
  const [litIndex, setLitIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setLitIndex((index) => (index + 1) % languages.length);
    }, litDurationMs);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const language = languages[litIndex];
    void speak(language.nameVoice, language, language.spokenName);
  }, [litIndex]);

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
    <div className="mx-auto flex w-full max-w-content flex-1 flex-col gap-lg p-md">
      <header className="flex justify-end">
        {/* TODO(CHA-01): explain the Challenger mode out loud and open it. */}
        <button
          type="button"
          className="flex min-h-touch items-center gap-sm rounded-control bg-highlight px-md text-hint font-bold text-on-highlight"
        >
          <StarIcon />
          Gagner des points
        </button>
      </header>

      <main className="flex flex-1 flex-col justify-center gap-md">
        <h1 className="text-center text-hint text-muted">Choisissez votre langue</h1>
        <ul className="flex flex-col gap-md">
          {languages.map((language, index) => (
            <li key={language.id}>
              <button
                type="button"
                onClick={() => void choose(index)}
                className={`flex h-language w-full items-center justify-center rounded-action text-label font-bold ${languageClasses[language.color]} ${
                  index === litIndex ? "outline-solid outline-8 outline-focus" : "opacity-60"
                }`}
              >
                {language.label}
              </button>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
