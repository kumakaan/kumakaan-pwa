"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { languageColorAt, type LanguageColor } from "@/config/languages";
import { guideUrl, voicePhrases } from "@/config/voice";
import { BigButton } from "@/components/ui/big-button";
import { PageShell } from "@/components/ui/page-shell";
import { CheckIcon, MicIcon, RetryIcon, SpeakerIcon } from "@/components/ui/icons";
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
import { ringOffset, ringSpots } from "./ring-layout";

// Full class names, so Tailwind finds them in the source. The color of a language is carried by its disc only.
const languageClasses: Record<LanguageColor, string> = {
  green: "bg-lang-green text-on-lang-green",
  yellow: "bg-lang-yellow text-on-lang-yellow",
  orange: "bg-lang-orange text-on-lang-orange",
  leaf: "bg-lang-leaf text-on-lang-leaf",
};

/** A button stays lit at least this long, and until the end of what it says. */
const litDurationMs = 2_000;
/** Silence between the end of a voice and the next button. */
const litPauseMs = 1_000;
/** The guides of a language not received after this long: its name is said instead. */
const guidesWaitMs = 4_000;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Home screen (SIM-01): buttons light up in turn and say their name, a tap picks the language. */
export default function Home() {
  const router = useRouter();
  const voice = useScreenVoice();
  const { list: languages, settled, reached } = useLanguages();
  // Kept by id: a list that arrives late, in another order, must not move the light during a voice.
  const [litId, setLitId] = useState<string | null>(null);
  // The touched language stays lit, with a check, while the next screen opens.
  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const languageGone = useLanguageGone();
  const stored = useStoredLanguage();
  const chosen = useRef(false);
  const litIndex = Math.max(0, languages.findIndex((language) => language.id === litId));
  const lit = languages.length > 0 ? languages[litIndex] : null;
  // First list, or the lit language is no longer offered: the first one is lit.
  if (lit && lit.id !== litId) setLitId(lit.id);
  const spots = ringSpots(languages.length);
  const shownIndex = chosenIndex ?? litIndex;
  const litSpot = lit ? spots[shownIndex % languages.length] : null;

  // Next.js keeps the state of a page that was left: the names must be said again on the next visit.
  useLayoutEffect(
    () => () => {
      chosen.current = false;
      setChosenIndex(null);
    },
    [],
  );

  // The lit language invites to choose it with its "choisir_langue" guide (said in that language);
  // without the guide, or if it fails, its name audio is said as before. Resolves once it is silent again.
  const sayLitName = useEffectEvent(async (isLeft: () => boolean) => {
    if (!lit || chosen.current) return;
    const target = lit;
    // Nothing is said to a signed-in person: no guide to wait for.
    if ((await readStoredMode().catch(() => "simple")) === "challenger") return;
    await Promise.race([ensureLanguageGuides(target.id), wait(guidesWaitMs)]);
    if (chosen.current || isLeft()) return;
    const guide = guideUrl("language-invite", target);
    // A sound that never starts or gets stuck must not stop the tour.
    if (guide && (await voice.auto.playAudioUrl(guide, { endWhenStuck: true })) !== "failed") return;
    if (chosen.current || isLeft() || !target.nameAudioUrl) return;
    await voice.auto.playAudioUrl(target.nameAudioUrl, { endWhenStuck: true });
  });
  const lightNext = useEffectEvent(() => {
    if (lit) setLitId(languages[(litIndex + 1) % languages.length].id);
  });
  // The tour: the next language is lit once the voice of this one is over. Keyed on the id: a fresh list
  // from the api replaces the objects but must not cut the voice nor repeat it.
  useEffect(() => {
    if (!litId) return;
    let left = false;
    void (async () => {
      await Promise.all([wait(litDurationMs), sayLitName(() => left).then(() => wait(litPauseMs))]);
      while (!left) {
        lightNext();
        // Still here with a single language: look again, the list may grow.
        await wait(litDurationMs);
      }
    })();
    return () => {
      left = true;
      voice.stop();
    };
  }, [litId, voice]);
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

  // No list on the phone and no way to get one: show what to do instead of showing nothing.
  // The API may also answer with no language at all: that is not a lost connection.
  const noList = settled && languages.length === 0;
  const noListPhrase = voicePhrases[reached ? "languages-none" : "languages-offline"];

  async function choose(index: number) {
    const language = languages[index];
    chosen.current = true;
    setChosenIndex(index);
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
            onClick={() => void refreshLanguages()}
          />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell width="wide">
      {/* Phones only: the web has the navbar. */}
      <AppHeader back={{ href: "/" }} hideOnWeb />

      <main className="flex flex-1 flex-col web:justify-center web:gap-lg">
        {languageGone ? (
          <p role="status" className="mb-md text-hint web:mb-none web:text-center">
            {voicePhrases["language-gone"]}
          </p>
        ) : null}
        <h1 className="text-title font-bold web:text-center">Choisissez votre langue</h1>
        <p className="mt-sm text-hint text-muted web:hidden">Touchez votre langue pour continuer.</p>
        {/*
         * One button per language, placed by the screen class: a list of rows on phones; on the web, a ring
         * around a microphone, with a line between the microphone and the lit language.
         */}
        <div className="mt-lg w-full web:relative web:mx-auto web:mt-none web:h-ring-height web:max-w-ring">
          {litSpot ? (
            // Box between the center and the middle of the lit button, same formula as the buttons
            // (plus 2px on each side so a straight line keeps a width); the line is its diagonal.
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute hidden text-focus web:block"
              style={{
                left: `calc(50% - 2px${litSpot.x < 0 ? ` + ${ringOffset(litSpot.x)}` : ""})`,
                top: `calc(50% - 2px${litSpot.y < 0 ? ` + ${ringOffset(litSpot.y)}` : ""})`,
                width: `calc(${ringOffset(Math.abs(litSpot.x))} + 4px)`,
                height: `calc(${ringOffset(Math.abs(litSpot.y))} + 4px)`,
              }}
            >
              <line
                x1={litSpot.x === 0 ? 50 : litSpot.x < 0 ? 100 : 0}
                y1={litSpot.y === 0 ? 50 : litSpot.y < 0 ? 100 : 0}
                x2={litSpot.x === 0 ? 50 : litSpot.x < 0 ? 0 : 100}
                y2={litSpot.y === 0 ? 50 : litSpot.y < 0 ? 0 : 100}
                stroke="currentColor"
                strokeWidth="3"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          ) : null}
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 hidden size-hub -translate-x-1/2 -translate-y-1/2 web:block"
          >
            {/* Two thin rings leave the microphone while a name is said; they start again with each name. */}
            {litSpot && chosenIndex === null ? (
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
          <ul className="flex flex-col gap-sm web:block">
            {languages.map((language, index) => {
              // Lit (its name is said) or chosen: pale green and a green border, never the color alone.
              const shown = index === shownIndex;
              const inUse = language.id === stored?.id;
              // Phones: the check is on the language in use, then on the touched one. Web: on the touched one only.
              const checked = chosenIndex === null ? inUse : index === chosenIndex;
              return (
                <li
                  key={language.id}
                  className="web:absolute web:h-language web:w-pad web:-translate-x-1/2 web:-translate-y-1/2"
                  // Without effect on the rows of the phone, which are not positioned.
                  style={{
                    left: `calc(50% + ${ringOffset(spots[index].x)})`,
                    top: `calc(50% + ${ringOffset(spots[index].y)})`,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => void choose(index)}
                    aria-current={inUse ? "true" : undefined}
                    className={`relative flex min-h-language size-full items-center gap-md rounded-card border-2 p-sm pr-md text-start text-label font-bold text-text web:flex-col-reverse web:justify-center web:gap-xs web:px-xs web:py-none web:text-center ${
                      shown ? "border-primary bg-primary-soft" : "border-border-strong bg-background web:border"
                    }`}
                  >
                    <span
                      className={`flex size-language-disc shrink-0 items-center justify-center rounded-full ${languageClasses[languageColorAt(index)]}`}
                    >
                      {shown ? <SoundBars active={chosenIndex === null} /> : <SpeakerIcon />}
                    </span>
                    <span className="min-w-0 flex-1 web:flex-none">{language.label}</span>
                    {checked ? (
                      <span
                        aria-hidden="true"
                        className={`flex size-lg shrink-0 items-center justify-center rounded-full bg-primary text-on-primary web:absolute web:-right-sm web:-top-sm web:size-auto web:p-xs ${
                          index === chosenIndex ? "" : "web:hidden"
                        }`}
                      >
                        <CheckIcon />
                      </span>
                    ) : (
                      <span
                        aria-hidden="true"
                        className="size-lg shrink-0 rounded-full border-2 border-border-strong web:hidden"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </main>
    </PageShell>
  );
}
