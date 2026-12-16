"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { languageColorAt, type LanguageColor } from "@/config/languages";
import { voicePhrases } from "@/config/voice";
import { BigButton } from "@/components/ui/big-button";
import { PageShell } from "@/components/ui/page-shell";
import { RetryIcon, SpeakerIcon } from "@/components/ui/icons";
import { SoundBars } from "@/components/ui/waves";
import { AppHeader } from "@/features/challenger/app-header";
import {
  changeLanguage,
  readSession,
  useLanguageGone,
  storeLanguage,
} from "@/features/contributor/contributor";
import { syncLanguagePack } from "@/features/languages/language-pack";
import { refreshLanguages, useLanguages } from "@/features/languages/languages";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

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
  const voice = useScreenVoice();
  const { list: languages, settled, reached } = useLanguages();
  const [litIndex, setLitIndex] = useState(0);
  const languageGone = useLanguageGone();
  const chosen = useRef(false);
  const [warningSaid, setWarningSaid] = useState(false);
  const lit = languages.length > 0 ? languages[litIndex % languages.length] : null;

  useEffect(() => {
    if (languages.length === 0) return;
    const timer = setInterval(() => {
      setLitIndex((index) => (index + 1) % languages.length);
    }, litDurationMs);
    return () => clearInterval(timer);
  }, [languages.length]);

  // The language kept on the phone is no longer offered: say it, then the names go on.
  useEffect(() => {
    if (!languageGone) return;
    let cancelled = false;
    void voice.auto.speakText(voicePhrases["language-gone"]).then(() => {
      if (!cancelled) setWarningSaid(true);
    });
    return () => {
      cancelled = true;
    };
  }, [languageGone, voice]);

  // Keyed on the id: a fresh list from the api replaces the objects but must not repeat the name.
  const sayLitName = useEffectEvent(() => {
    if (lit && !chosen.current) void voice.auto.speak("language-name", lit, lit.spokenName);
  });
  const litId = lit?.id;
  useEffect(() => {
    if (languageGone && !warningSaid) return;
    sayLitName();
  }, [litId, languageGone, warningSaid]);

  // No list on the phone and no way to get one: say what to do instead of showing nothing.
  // The API may also answer with no language at all: that is not a lost connection.
  const noList = settled && languages.length === 0;
  const noListPhrase = voicePhrases[reached ? "languages-none" : "languages-offline"];
  useEffect(() => {
    if (noList) void voice.auto.speakText(noListPhrase);
  }, [noList, noListPhrase, voice]);

  async function choose(index: number) {
    const language = languages[index];
    chosen.current = true;
    voice.stop();
    // A person who already has a session keeps it: only the language changes.
    if (readSession()) {
      await changeLanguage(language.id);
      void syncLanguagePack(language.id);
      router.push("/mission");
      return;
    }
    storeLanguage(language.id);
    void syncLanguagePack(language.id);
    router.push("/consentement");
  }

  if (noList) {
    return (
      <PageShell>
        <AppHeader />
        <div className="flex flex-1 flex-col gap-lg web:my-auto web:flex-none">
          <main className="flex flex-1 flex-col justify-center web:flex-none">
            <p role="alert" className="text-center text-hint font-semibold">
              {noListPhrase}
            </p>
          </main>
          <BigButton
            tone="primary"
            shape="main"
            icon={<RetryIcon />}
            label="Réessayer"
            onClick={() => {
              void voice.auto.speakText(noListPhrase);
              void refreshLanguages();
            }}
          />
        </div>
      </PageShell>
    );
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
