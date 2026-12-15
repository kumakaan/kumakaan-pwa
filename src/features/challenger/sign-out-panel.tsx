"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { CrossIcon, LogoutIcon } from "@/components/ui/icons";
import { signOut, signOutQuestion, waitingSentence } from "@/features/challenger/sign-out";
import { speakText, stopSpeaking } from "@/lib/voice/speak";

/** "Se déconnecter" with a confirmation first; the question is said out loud and shown. */
export function SignOutPanel() {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  function ask() {
    setNotice(null);
    setAsking(true);
    void speakText(signOutQuestion);
  }

  function cancel() {
    stopSpeaking();
    setAsking(false);
  }

  async function confirm() {
    stopSpeaking();
    setBusy(true);
    const outcome = await signOut();
    setBusy(false);
    if (outcome.done) {
      router.replace("/");
      return;
    }
    const sentence = waitingSentence(outcome.waiting);
    setNotice(sentence);
    setAsking(false);
    void speakText(sentence);
  }

  if (!asking) {
    return (
      <div className="flex flex-col gap-sm">
        {notice && (
          <p role="alert" className="text-hint font-semibold text-error-text">
            {notice}
          </p>
        )}
        <BigButton tone="light" shape="wide" icon={<LogoutIcon />} label="Se déconnecter" onClick={ask} />
      </div>
    );
  }

  return (
    <div role="alertdialog" aria-label="Se déconnecter" className="flex flex-col gap-md rounded-card border border-border p-md">
      <p className="text-hint font-semibold">{signOutQuestion}</p>
      <BigButton
        tone="danger"
        shape="wide"
        icon={<LogoutIcon />}
        label="Oui, me déconnecter"
        disabled={busy}
        onClick={() => void confirm()}
      />
      <BigButton tone="light" shape="wide" icon={<CrossIcon />} label="Annuler" disabled={busy} onClick={cancel} />
    </div>
  );
}
