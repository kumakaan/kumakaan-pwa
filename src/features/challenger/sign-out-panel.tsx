"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BigButton } from "@/components/ui/big-button";
import { CrossIcon, LogoutIcon } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/icon-button";
import { signOut, signOutQuestion, waitingSentence } from "@/features/challenger/sign-out";

/**
 * "Se déconnecter" with a confirmation first.
 * Returns the icon button to put in a row, and the message or question to show under it.
 */
export function useSignOut(): { trigger: ReactNode; panel: ReactNode; open: boolean } {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  function ask() {
    setNotice(null);
    setAsking(true);
  }

  function cancel() {
    setAsking(false);
  }

  async function confirm() {
    setBusy(true);
    const outcome = await signOut();
    setBusy(false);
    if (outcome.done) {
      router.replace("/");
      return;
    }
    setNotice(waitingSentence(outcome.waiting));
    setAsking(false);
  }

  const trigger = <IconButton icon={<LogoutIcon />} label="Se déconnecter" onClick={ask} />;

  if (!asking) {
    return {
      open: false,
      trigger,
      panel: notice && (
        <p role="alert" className="text-hint font-semibold text-error-text">
          {notice}
        </p>
      ),
    };
  }

  return {
    open: true,
    trigger,
    panel: (
      <div role="alertdialog" aria-label="Se déconnecter" className="flex flex-col gap-md rounded-card border border-border p-md">
        <p className="text-hint font-semibold">{signOutQuestion}</p>
        <BigButton
          tone="success"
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
