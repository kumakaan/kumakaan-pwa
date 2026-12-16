"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BigButton } from "@/components/ui/big-button";
import { CrossIcon, TrashIcon } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/icon-button";
import {
  deleteAccount,
  deleteAccountDone,
  deleteAccountFailed,
  deleteAccountQuestion,
  deleteAccountSure,
} from "@/features/challenger/delete-account";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

/**
 * "Supprimer mon compte": two confirmations in a row, each said out loud and shown, then the phone is wiped.
 * Returns the icon button to put in a row, and the message or questions to show under it.
 */
export function useDeleteAccount(): { trigger: ReactNode; panel: ReactNode } {
  const router = useRouter();
  const voice = useScreenVoice();
  const [step, setStep] = useState<"idle" | "first" | "second">("idle");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  function goTo(next: "idle" | "first" | "second", sentence?: string) {
    setNotice(null);
    setStep(next);
    if (sentence) void voice.auto.speakText(sentence);
    else voice.stop();
  }

  async function confirm() {
    voice.stop();
    setBusy(true);
    const outcome = await deleteAccount();
    setBusy(false);
    if (outcome === "deleted") {
      // Said before leaving: a voice started after the screen is left would speak over the next one.
      await voice.auto.speakText(deleteAccountDone);
      router.replace("/");
      return;
    }
    setNotice(deleteAccountFailed);
    setStep("idle");
    void voice.auto.speakText(deleteAccountFailed);
  }

  const trigger = (
    <IconButton
      icon={<TrashIcon />}
      label="Supprimer mon compte"
      danger
      onClick={() => goTo("first", deleteAccountQuestion)}
    />
  );

  if (step === "idle") {
    return {
      trigger,
      panel: notice && (
        <p role="alert" className="text-hint font-semibold text-error-text">
          {notice}
        </p>
      ),
    };
  }

  const first = step === "first";
  return {
    trigger,
    panel: (
    <div role="alertdialog" aria-label="Supprimer mon compte" className="flex flex-col gap-md rounded-card border border-danger p-md">
      <p className="text-hint font-semibold">{first ? deleteAccountQuestion : deleteAccountSure}</p>
      {first ? (
        <BigButton
          tone="danger"
          shape="wide"
          icon={<TrashIcon />}
          label="Oui, continuer"
          onClick={() => goTo("second", deleteAccountSure)}
        />
      ) : (
        <BigButton
          tone="danger"
          shape="wide"
          icon={<TrashIcon />}
          label="Oui, tout supprimer"
          disabled={busy}
          onClick={() => void confirm()}
        />
      )}
      <BigButton
        tone="light"
        shape="wide"
        icon={<CrossIcon />}
        label="Non, garder mon compte"
        disabled={busy}
        onClick={() => goTo("idle")}
      />
    </div>
  ),
  };
}
