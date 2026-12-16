"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BigButton } from "@/components/ui/big-button";
import { CrossIcon, LogoutIcon } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/icon-button";
import { signOut, signOutQuestion, waitingSentence } from "@/features/challenger/sign-out";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

/**
 * "Se déconnecter" with a confirmation first; the question is said out loud and shown.
 * Returns the icon button to put in a row, and the message or question to show under it.
 */
export function useSignOut(): { trigger: ReactNode; panel: ReactNode } {
  const router = useRouter();
  const voice = useScreenVoice();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  function ask() {
    setNotice(null);
    setAsking(true);
    void voice.auto.speakText(signOutQuestion);
  }

  function cancel() {
    voice.stop();
    setAsking(false);
  }

  async function confirm() {
    voice.stop();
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
    void voice.auto.speakText(sentence);
  }

  const trigger = <IconButton icon={<LogoutIcon />} label="Se déconnecter" onClick={ask} />;

  if (!asking) {
    return {
      trigger,
      panel: notice && (
        <p role="alert" className="text-hint font-semibold text-error-text">
          {notice}
        </p>
      ),
    };
  }

  return {
    trigger,
    panel: (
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
    ),
  };
}
