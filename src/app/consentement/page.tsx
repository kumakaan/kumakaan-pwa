"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { CheckIcon, CrossIcon, LargeIcon, SpeakerIcon } from "@/components/ui/icons";
import { SoundBars } from "@/components/ui/waves";
import { PageShell } from "@/components/ui/page-shell";
import { AppHeader } from "@/features/challenger/app-header";
import { acceptConsent, useStoredLanguage } from "@/features/contributor/contributor";
import { voicePhrases } from "@/config/voice";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

/** A press on the green button longer than this repeats the explanation. */
const longPressMs = 600;

/** Consent screen (SIM-02): spoken explanation, green to accept, red to refuse. */
export default function ConsentPage() {
  const router = useRouter();
  const voice = useScreenVoice();
  const language = useStoredLanguage();
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasLongPress = useRef(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (language === null) {
      router.replace("/langue");
      return;
    }
    if (!language) return;
    void voice.auto.speak("consent", language);
    return voice.stop;
  }, [language, router, voice]);

  // A press still counting when the screen goes away must not say anything.
  useEffect(
    () => () => {
      if (pressTimer.current) clearTimeout(pressTimer.current);
    },
    [],
  );

  if (!language) return null;

  function startPress() {
    wasLongPress.current = false;
    pressTimer.current = setTimeout(() => {
      wasLongPress.current = true;
      // The person asked for it with a long press.
      if (language) void voice.manual.speak("consent", language);
    }, longPressMs);
  }

  function endPress() {
    if (pressTimer.current) clearTimeout(pressTimer.current);
  }

  async function accept() {
    if (wasLongPress.current || !language) return;
    voice.stop();
    setProblem(null);
    const outcome = await acceptConsent(language.id);
    if (outcome === "refused") {
      const message = voicePhrases["register-refused"];
      setProblem(message);
      void voice.auto.speak("register-refused", language, message);
      return;
    }
    // Without a connection the registration is replayed later: the person goes on.
    if (outcome === "later") await voice.auto.speak("no-connection", language);
    if (!voice.isAlive()) return;
    router.push("/mission");
  }

  async function refuse() {
    if (!language) return;
    await voice.auto.speak("consent-refused", language);
    if (!voice.isAlive()) return;
    router.push("/langue");
  }

  return (
    <PageShell>
      <AppHeader back={{ href: "/langue" }} />
      <main className="flex flex-1 flex-col items-center justify-center gap-md text-center">
        <span className="flex size-mic items-center justify-center rounded-card border border-border text-primary">
          <LargeIcon>
            <SpeakerIcon />
          </LargeIcon>
        </span>
        <span className="text-primary">
          <SoundBars />
        </span>
        <h1 className="text-hint text-muted">Maintenez le bouton vert pour réécouter</h1>
      </main>
      <div className="flex flex-col gap-md">
        {problem && (
          <p role="alert" className="text-center text-hint font-semibold text-error-text">
            {problem} Appuyez sur le bouton vert pour réessayer.
          </p>
        )}
        <BigButton
          tone="success"
          shape="main"
          icon={<CheckIcon />}
          label="Oui"
          onPointerDown={startPress}
          onPointerUp={endPress}
          onPointerLeave={endPress}
          onPointerCancel={endPress}
          onContextMenu={(event) => event.preventDefault()}
          onClick={accept}
        />
        <BigButton tone="danger" shape="wide" icon={<CrossIcon />} label="Non" onClick={refuse} />
      </div>
    </PageShell>
  );
}
