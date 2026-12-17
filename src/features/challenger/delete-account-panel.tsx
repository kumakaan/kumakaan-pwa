"use client";

import { useState, type ReactNode } from "react";
import { BigButton } from "@/components/ui/big-button";
import { CrossIcon, TrashIcon } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/icon-button";
import {
  deleteAccount,
  deleteAccountFailed,
  deleteAccountQuestion,
  deleteAccountSure,
} from "@/features/challenger/delete-account";

/**
 * "Supprimer mon compte": two confirmations in a row, then the phone is wiped.
 * Returns the icon button to put in a row, and the message or questions to show under it.
 * `onDeleted` runs once the account is deleted, just before the phone is wiped.
 */
export function useDeleteAccount(onDeleted: () => void): { trigger: ReactNode; panel: ReactNode; open: boolean } {
  const [step, setStep] = useState<"idle" | "first" | "second">("idle");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  function goTo(next: "idle" | "first" | "second") {
    setNotice(null);
    setStep(next);
  }

  async function confirm() {
    setBusy(true);
    const outcome = await deleteAccount(onDeleted);
    setBusy(false);
    // Deleted: the profile screen shows the confirmation (it takes over once the session is wiped).
    if (outcome === "deleted") return;
    setNotice(deleteAccountFailed);
    setStep("idle");
  }

  const trigger = (
    <IconButton
      icon={<TrashIcon />}
      label="Supprimer mon compte"
      danger
      onClick={() => goTo("first")}
    />
  );

  if (step === "idle") {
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

  const first = step === "first";
  return {
    open: true,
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
          onClick={() => goTo("second")}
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
