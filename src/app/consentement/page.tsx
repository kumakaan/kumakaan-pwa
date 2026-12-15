"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { CheckIcon, CrossIcon } from "@/components/ui/icons";
import { ChallengerButton } from "@/features/challenger/challenger-button";
import { acceptConsent, useStoredLanguage } from "@/features/contributor/contributor";
import { voicePhrases } from "@/config/voice";
import { speak, stopSpeaking } from "@/lib/voice/speak";

/** A press on the green button longer than this repeats the explanation. */
const longPressMs = 600;

/** Consent screen (SIM-02): spoken explanation, green to accept, red to refuse. */
export default function ConsentPage() {
  const router = useRouter();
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
    void speak("consent", language);
    return stopSpeaking;
  }, [language, router]);

  if (!language) return null;

  function startPress() {
    wasLongPress.current = false;
    pressTimer.current = setTimeout(() => {
      wasLongPress.current = true;
      if (language) void speak("consent", language);
    }, longPressMs);
  }

  function endPress() {
    if (pressTimer.current) clearTimeout(pressTimer.current);
  }

  async function accept() {
    if (wasLongPress.current || !language) return;
    stopSpeaking();
    setProblem(null);
    const outcome = await acceptConsent(language.id);
    if (outcome === "refused") {
      const message = voicePhrases["register-refused"];
      setProblem(message);
      void speak("register-refused", language, message);
      return;
    }
    // Without a connection the registration is replayed later: the person goes on.
    if (outcome === "later") await speak("no-connection", language);
    router.push("/mission");
  }

  async function refuse() {
    if (!language) return;
    await speak("consent-refused", language);
    router.push("/langue");
  }

  return (
    <div className="mx-auto flex w-full max-w-content flex-1 flex-col gap-md p-md">
      <header className="flex justify-end">
        <ChallengerButton />
      </header>
      <main className="flex flex-1 flex-col justify-center gap-md">
      <h1 className="text-center text-hint text-muted">
        Maintenez le bouton vert pour réécouter
      </h1>
      <BigButton
        tone="success"
        shape="wide"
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
      {problem && (
        <p role="alert" className="text-center text-hint">
          {problem} Appuyez sur le bouton vert pour réessayer.
        </p>
      )}
      </main>
    </div>
  );
}
