"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { languageColorAt, type LanguageColor } from "@/config/languages";
import { guideUrl, voicePhrases } from "@/config/voice";
import { BigButton } from "@/components/ui/big-button";
import { PageShell } from "@/components/ui/page-shell";
import { MicIcon, RetryIcon, SpeakerIcon } from "@/components/ui/icons";
import { SoundBars } from "@/components/ui/waves";
import { AppHeader } from "@/features/challenger/app-header";
import {
  changeLanguage,
  readSession,
  useLanguageGone,
  storeLanguage,
} from "@/features/contributor/contributor";
import { readStoredMode } from "@/features/challenger/challenger";
import { ensureLanguageGuides, syncLanguagePack } from "@/features/languages/language-pack";
import { refreshLanguages, useLanguages } from "@/features/languages/languages";
import { useScreenVoice } from "@/features/voice/use-screen-voice";
import { ringHeight, ringOffsetX, ringOffsetY, ringSpots } from "./ring-layout";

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
  const spots = ringSpots(languages.length);
  const litSpot = lit ? spots[litIndex % languages.length] : null;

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
      <AppHeader />

      <main className="flex flex-1 flex-col justify-center gap-lg">
        {languageGone ? (
          <p role="status" className="text-center text-hint">
            {voicePhrases["language-gone"]}
          </p>
        ) : null}
        <h1 className="text-center text-title font-bold">Choisissez votre langue</h1>
        {/* Microphone in the middle, languages around it: the lit one is linked to the microphone. */}
        <div
          className="relative mx-auto w-full max-w-ring"
          style={{ height: ringHeight(spots) }}
        >
          {litSpot ? (
            // Box between the center and the middle of the lit button, same formula as the buttons
            // (plus 2px on each side so a straight line keeps a width); the line is its diagonal.
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute text-focus"
              style={{
                left: `calc(50% - 2px${litSpot.cx < 0 ? ` + ${ringOffsetX(litSpot)}` : ""})`,
                top: `calc(50% - 2px${litSpot.cy < 0 ? ` + ${ringOffsetY(litSpot)}` : ""})`,
                width: `calc(${ringOffsetX(litSpot)} * ${litSpot.cx < 0 ? -1 : 1} + 4px)`,
                height: `calc(${ringOffsetY(litSpot)} * ${litSpot.cy < 0 ? -1 : 1} + 4px)`,
              }}
            >
              <line
                x1={litSpot.cx === 0 ? 50 : litSpot.cx < 0 ? 100 : 0}
                y1={litSpot.cy === 0 ? 50 : litSpot.cy < 0 ? 100 : 0}
                x2={litSpot.cx === 0 ? 50 : litSpot.cx < 0 ? 0 : 100}
                y2={litSpot.cy === 0 ? 50 : litSpot.cy < 0 ? 0 : 100}
                stroke="currentColor"
                strokeWidth="3"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          ) : null}
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 size-hub -translate-x-1/2 -translate-y-1/2"
          >
            {/* Two thin rings leave the microphone while a name is said; they start again with each name. */}
            {litSpot ? (
              <span key={litId} className="hidden motion-safe:block">
                <span className="absolute inset-none rounded-full border-2 border-primary opacity-0 motion-safe:animate-ripple" />
                <span className="kk-ripple-late absolute inset-none rounded-full border-2 border-primary opacity-0 motion-safe:animate-ripple" />
              </span>
            ) : null}
            <span className="kk-hub relative flex size-full items-center justify-center rounded-full border-primary bg-background text-primary">
              <span className="kk-icon-hub flex">
                <MicIcon />
              </span>
            </span>
          </div>
          <ul>
            {languages.map((language, index) => (
              <li
                key={language.id}
                className="absolute h-language w-pad"
                style={{
                  left: `calc(50% + ${ringOffsetX(spots[index])})`,
                  top: `calc(50% + ${ringOffsetY(spots[index])})`,
                  transform: "translate(-50%, -50%)",
                }}
              >
                <button
                  type="button"
                  onClick={() => void choose(index)}
                  className={`flex size-full flex-col items-center justify-center gap-xs rounded-action px-xs text-label font-bold ${languageClasses[languageColorAt(index)]} ${
                    index === litIndex ? "outline-solid outline-4 outline-offset-2 outline-focus" : ""
                  }`}
                >
                  {language.label}
                  {index === litIndex ? <SoundBars /> : <SpeakerIcon />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </PageShell>
  );
}
