"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { languageColorAt, type LanguageColor } from "@/config/languages";
import { guideUrl, voicePhrases } from "@/config/voice";
import { BigButton } from "@/components/ui/big-button";
import { PageShell } from "@/components/ui/page-shell";
import Link from "next/link";
import { BackIcon, CheckIcon, RetryIcon, SpeakerIcon } from "@/components/ui/icons";
import { SoundBars } from "@/components/ui/waves";
import { AppHeader } from "@/features/challenger/app-header";
import {
  changeLanguage,
  readSession,
  useLanguageGone,
  useStoredLanguage,
  storeLanguage,
} from "@/features/contributor/contributor";
import { readStoredMode } from "@/features/challenger/challenger";
import { ensureLanguageGuides, syncLanguagePack } from "@/features/languages/language-pack";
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
  const stored = useStoredLanguage();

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
  // The lit language invites to choose it with its "choisir_langue" guide (said in that language);
  // without the guide, or if it fails, its name audio is said as before.
  const litIdRef = useRef<string | undefined>(undefined);
  const sayLitName = useEffectEvent(async () => {
    if (!lit || chosen.current) return;
    const target = lit;
    await ensureLanguageGuides(target.id);
    if (chosen.current || litIdRef.current !== target.id) return;
    const guide = guideUrl("language-invite", target);
    if (guide && (await voice.auto.playAudioUrl(guide)) !== "failed") return;
    if (chosen.current || litIdRef.current !== target.id) return;
    await voice.auto.speak("language-name", target, target.spokenName);
  });
  const litId = lit?.id;
  useEffect(() => {
    litIdRef.current = litId;
  }, [litId]);
  // The other languages get their guides ready while the first one speaks
  // (not for a signed-in person: automatic voices are silent for them).
  const languageIds = languages.map((language) => language.id).join(",");
  useEffect(() => {
    let cancelled = false;
    void readStoredMode().then((mode) => {
      if (cancelled || mode === "challenger") return;
      languageIds.split(",").filter(Boolean).forEach((code) => void ensureLanguageGuides(code));
    });
    return () => {
      cancelled = true;
    };
  }, [languageIds]);
  useEffect(() => {
    if (languageGone && !warningSaid) return;
    void sayLitName();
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
      {/* Phones: back button in the header. The web has the navbar, and a Retour link under the languages. */}
      <AppHeader back={{ href: "/" }} hideOnWeb />

      <main className="flex flex-1 flex-col web:items-center web:justify-center web:text-center">
        {languageGone ? (
          <p role="status" className="mb-md text-hint">
            {voicePhrases["language-gone"]}
          </p>
        ) : null}
        <h1 className="text-heading font-semibold">Choisissez votre langue</h1>
        <p className="mt-sm text-hint text-muted">Touchez votre langue pour continuer.</p>
        {/*
         * One row per language on phones, one card per language on the web (three per line, the last line centered).
         * The language that says its name has a green edge and moving bars; the one in use has a check mark.
         */}
        <div className="mt-lg w-full web:mt-xl web:max-w-content">
          <ul className="flex flex-col gap-sm web:-mx-sm web:flex-row web:flex-wrap web:justify-center web:gap-none">
            {languages.map((language, index) => {
              const speaking = index === litIndex;
              const inUse = language.id === stored?.id;
              return (
                <li key={language.id} className="web:basis-1/3 web:p-sm">
                  <button
                    type="button"
                    onClick={() => void choose(index)}
                    aria-current={inUse ? "true" : undefined}
                    className={`relative flex min-h-language w-full items-center gap-md rounded-card border-2 bg-background p-sm pr-md text-start web:h-full web:flex-col web:justify-center web:px-lg web:py-xl web:text-center ${
                      speaking ? "border-primary" : "border-border"
                    }`}
                  >
                    <span
                      className={`flex size-main shrink-0 items-center justify-center rounded-full web:size-choice ${languageClasses[languageColorAt(index)]}`}
                    >
                      <span className="kk-icon-language flex h-icon-language items-center">
                        {speaking ? <SoundBars fill /> : <SpeakerIcon />}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1 text-label font-semibold text-text web:flex-none web:text-title">
                      {language.label}
                    </span>
                    {inUse ? (
                      <span
                        aria-hidden="true"
                        className="flex size-lg shrink-0 items-center justify-center rounded-full bg-primary text-on-primary web:absolute web:right-md web:top-md"
                      >
                        <CheckIcon />
                      </span>
                    ) : (
                      <span aria-hidden="true" className="size-lg shrink-0 rounded-full border-2 border-border-strong web:hidden" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <Link
          href="/"
          className="mt-xl hidden min-h-touch items-center gap-xs px-sm text-hint font-semibold text-muted web:flex"
        >
          <BackIcon />
          Retour
        </Link>
      </main>
    </PageShell>
  );
}
