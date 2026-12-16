"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { BigButton } from "@/components/ui/big-button";
import { DownloadIcon, MenuDotsIcon, PlusSquareIcon, ShareIcon } from "@/components/ui/icons";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { promptInstall, useInstallState } from "@/features/install/install";
import { useScreenVoice } from "@/features/voice/use-screen-voice";
import { voicePhrases } from "@/config/voice";

/** One step of the guide: a big picture, then a short sentence. */
function Step({ number, icon, children }: { number: number; icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-md">
      <span
        aria-hidden="true"
        className="flex size-touch shrink-0 items-center justify-center rounded-control bg-surface text-primary"
      >
        {icon}
      </span>
      <span className="text-hint">
        <span className="font-bold">{number}. </span>
        {children}
      </span>
    </li>
  );
}

/**
 * "Installer l'application". Opens the real install window where the browser
 * allows it, a guide in pictures on iOS Safari and Firefox on Android, and
 * shows nothing when the app is already installed or cannot be. `quiet`
 * makes it a small text action, for a screen where another action leads.
 */
export function InstallButton({ quiet = false }: { quiet?: boolean }) {
  const state = useInstallState();
  const voice = useScreenVoice();
  const language = useStoredLanguage();
  const [guideOpen, setGuideOpen] = useState(false);
  const guide = useRef<HTMLDivElement>(null);

  // The guide opens below the button: bring it into view.
  useEffect(() => {
    if (guideOpen) guide.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [guideOpen]);

  if (state === "none") return null;

  function open() {
    if (state === "prompt") {
      void promptInstall();
      return;
    }
    setGuideOpen(true);
    if (language) void voice.auto.speak("install", language);
    else void voice.auto.speakText(voicePhrases.install);
  }

  function close() {
    voice.stop();
    setGuideOpen(false);
  }

  return (
    <div className="flex flex-col gap-md">
      {quiet ? (
        <button
          type="button"
          onClick={open}
          className="flex min-h-touch items-center justify-center gap-sm px-md text-hint font-semibold text-primary underline"
        >
          <DownloadIcon />
          Installer l&apos;application
        </button>
      ) : (
        <BigButton
          tone="light"
          shape="wide"
          icon={<DownloadIcon />}
          label="Installer l'application"
          onClick={open}
        />
      )}
      {guideOpen && (
        <div
          ref={guide}
          role="dialog"
          aria-label="Installer l'application"
          className="flex flex-col gap-md rounded-card border border-border p-md"
        >
          <p className="text-hint font-semibold">Ajoutez Koumakaan à l&apos;écran d&apos;accueil :</p>
          {state === "guide-ios" ? (
            <ol className="flex flex-col gap-md">
              <Step number={1} icon={<ShareIcon />}>
                Touchez « Partager », en bas de l&apos;écran.
              </Step>
              <Step number={2} icon={<PlusSquareIcon />}>
                Choisissez « Sur l&apos;écran d&apos;accueil ».
              </Step>
              <Step number={3} icon={<DownloadIcon />}>
                Touchez « Ajouter ».
              </Step>
            </ol>
          ) : (
            <ol className="flex flex-col gap-md">
              <Step number={1} icon={<MenuDotsIcon />}>
                Touchez le menu du navigateur (trois points).
              </Step>
              <Step number={2} icon={<DownloadIcon />}>
                Choisissez « Installer ».
              </Step>
            </ol>
          )}
          <button
            type="button"
            onClick={close}
            className="flex min-h-touch items-center justify-center rounded-pill px-md text-hint font-semibold text-muted"
          >
            Fermer
          </button>
        </div>
      )}
    </div>
  );
}
