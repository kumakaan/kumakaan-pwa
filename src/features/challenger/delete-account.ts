import { clearSession } from "@/features/contributor/contributor";
import { api } from "@/lib/api/client";
import { db } from "@/lib/db/database";

/** First question: what is lost. */
export const deleteAccountQuestion =
  "Voulez-vous supprimer votre compte ? Toutes vos voix et vos points seront effacés. On ne peut pas revenir en arrière.";

/** Second question, so a single wrong tap never deletes anything. */
export const deleteAccountSure = "Dernière question. Êtes-vous sûr de vouloir tout supprimer pour toujours ?";

export const deleteAccountDone = "Votre compte est supprimé. Vos voix sont effacées.";

export const deleteAccountFailed =
  "Le compte n'a pas été supprimé. Rien n'est perdu. Connectez-vous à internet puis réessayez.";

/** Forgets everything the phone kept for this person: session (with points and figures), voices, verdicts, missions, pack. */
async function wipeLocalData(): Promise<void> {
  await clearSession();
  await Promise.all([
    db.recording.clear(),
    db.validation.clear(),
    db.prompt.clear(),
    db.assignment.clear(),
    db.rewardEvent.clear(),
    db.languagePack.clear(),
  ]);
}

/**
 * Deletes the account on the API (the voices leave the server and the token
 * stops working), then wipes the phone. Without a connection nothing is
 * deleted anywhere. A 401 means the API no longer knows this phone: there is
 * nothing left to delete there, the phone is wiped all the same. `onDeleted`
 * runs just before the wipe, which makes the profile screen redirect.
 */
export async function deleteAccount(onDeleted: () => void): Promise<"deleted" | "failed"> {
  let status: number;
  try {
    status = (await api.DELETE("/api/v1/me")).response.status;
  } catch {
    return "failed";
  }
  if (status !== 401 && (status < 200 || status >= 300)) return "failed";
  onDeleted();
  await wipeLocalData();
  return "deleted";
}
