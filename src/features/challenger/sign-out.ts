import { clearSession } from "@/features/contributor/contributor";
import { sendPending } from "@/features/sync/send-queue";
import { sendPendingVotes } from "@/features/sync/send-votes";
import { db } from "@/lib/db/database";

/** What is said and shown when the person is asked to confirm. */
export const signOutQuestion =
  "Voulez-vous vous déconnecter de ce téléphone ? Vos points restent sur votre compte. Vous pourrez revenir avec votre numéro ou votre email.";

/** Shown when something could not be sent yet: nothing is lost, the person is not signed out. */
export function waitingSentence(count: number): string {
  const things = count > 1 ? `${count} choses ne sont pas encore parties` : "1 chose n'est pas encore partie";
  return `Pas de déconnexion pour le moment : ${things}. Connectez-vous à internet puis réessayez, rien n'est perdu.`;
}

/** Voices and verdicts kept on the phone that the API did not receive yet. */
async function countWaiting(): Promise<number> {
  const isWaiting = (status: string) => status === "local" || status === "pending";
  const [voices, verdicts] = await Promise.all([
    db.recording.filter((row) => isWaiting(row.uploadStatus)).count(),
    db.validation.filter((row) => isWaiting(row.uploadStatus)).count(),
  ]);
  return voices + verdicts;
}

/**
 * Signs out of the Challenger account on this phone. Everything waiting is
 * sent first; if something stays, nothing is forgotten and the number still
 * waiting is returned. The API has no sign-out route: the phone forgets its
 * own token, and the person starts again from the simple journey.
 */
export async function signOut(): Promise<{ done: true } | { done: false; waiting: number }> {
  await Promise.all([sendPending().catch(() => undefined), sendPendingVotes().catch(() => undefined)]);
  const waiting = await countWaiting();
  if (waiting > 0) return { done: false, waiting };
  await clearSession();
  return { done: true };
}
