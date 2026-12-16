"use client";

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { BigButton } from "@/components/ui/big-button";
import { DownloadIcon, MenuDotsIcon, PlusSquareIcon, ShareIcon } from "@/components/ui/icons";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { promptInstall, useInstallState, type InstallState } from "@/features/install/install";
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
 * Shared by the home screen, the web navbar and the phone header: the state,
 * the guide open or not, and what a tap does. The real install window opens
 * where the browser allows it, a guide opens otherwise (with its voice).
 */
function useInstall() {
  const state = useInstallState();
  const voice = useScreenVoice();
  const language = useStoredLanguage();
  const [guideOpen, setGuideOpen] = useState(false);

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

  return { state, guideOpen, open, close };
}

/** The guide in pictures, with its "Fermer" button (Escape closes it too). */
function InstallGuide({
  state,
  onClose,
  className,
  guideRef,
}: {
  state: InstallState;
  onClose: () => void;
  className: string;
  guideRef?: Ref<HTMLDivElement>;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div ref={guideRef} role="dialog" aria-label="Installer l'application" className={className}>
      <p className="text-hint font-semibold">
        {state === "guide-menu" ? "Installez Koumakaan sur cet appareil :" : "Ajoutez Koumakaan à l'écran d'accueil :"}
      </p>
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
      ) : state === "guide-menu" ? (
        <>
          <ol className="flex flex-col gap-md">
            <Step number={1} icon={<MenuDotsIcon />}>
              Ouvrez le menu du navigateur (trois points).
            </Step>
            <Step number={2} icon={<DownloadIcon />}>
              Choisissez « Installer Koumakaan » ou « Installer l&apos;application ». Sur ordinateur, Chrome peut la
              ranger sous « Caster, enregistrer et partager ».
            </Step>
          </ol>
          <p className="text-hint text-muted">
            Si Koumakaan est déjà installé sur cet appareil, ouvrez-le depuis vos applications.
          </p>
        </>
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
        onClick={onClose}
        className="flex min-h-touch items-center justify-center rounded-pill px-md text-hint font-semibold text-muted"
      >
        Fermer
      </button>
    </div>
  );
}

const panelClasses =
  "absolute right-none top-full z-20 mt-sm flex max-w-full flex-col gap-md rounded-card border border-border bg-background p-md";

/**
 * "Installer l'application". Opens the real install window where the browser
 * allows it, a guide in pictures otherwise, and shows nothing when the app is
 * already installed. `quiet` makes it a small text action, for a screen where
 * another action leads.
 */
export function InstallButton({ quiet = false }: { quiet?: boolean }) {
  const { state, guideOpen, open, close } = useInstall();
  const guide = useRef<HTMLDivElement>(null);

  // The guide opens below the button: bring it into view.
  useEffect(() => {
    if (guideOpen) guide.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [guideOpen]);

  if (state === "none") return null;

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
        <InstallGuide
          state={state}
          onClose={close}
          guideRef={guide}
          className="flex flex-col gap-md rounded-card border border-border p-md"
        />
      )}
    </div>
  );
}

/**
 * Permanent "Installer" link of the web navbar. The guide is a panel under the
 * navbar (the navbar is its positioned parent), never pushed into its flow.
 */
export function InstallNavButton({ className }: { className: string }) {
  const { state, guideOpen, open, close } = useInstall();
  if (state === "none") return null;
  return (
    <>
      <button type="button" onClick={guideOpen ? close : open} aria-label="Installer l'application" className={`${className} min-w-touch justify-center`}>
        <DownloadIcon />
        <span className="max-wide:sr-only">Installer</span>
      </button>
      {guideOpen && <InstallGuide state={state} onClose={close} className={`${panelClasses} w-form`} />}
    </>
  );
}

/**
 * "Installer" tab of the phone tab bar (the header is too narrow for it next to
 * the gold points button). The guide opens as a panel above the tab bar, which
 * is its positioned parent. `className` gives the look of the other tabs.
 */
export function InstallTabButton({ className }: { className: string }) {
  const { state, guideOpen, open, close } = useInstall();
  if (state === "none") return null;
  return (
    <li className="min-w-0 flex-1">
      <button type="button" onClick={guideOpen ? close : open} aria-label="Installer l'application" className={className}>
        <DownloadIcon />
        <span className="max-w-full truncate">Installer</span>
      </button>
      {guideOpen && (
        <InstallGuide
          state={state}
          onClose={close}
          className="absolute inset-x-none bottom-full z-20 mx-md mb-sm flex flex-col gap-md rounded-card border border-border bg-background p-md"
        />
      )}
    </li>
  );
}
