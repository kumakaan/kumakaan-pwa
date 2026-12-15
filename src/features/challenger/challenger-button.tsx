"use client";

import { useRouter } from "next/navigation";
import { StarIcon } from "@/components/ui/icons";
import { voicePhrases } from "@/config/voice";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { speak, speakText, unlockSound } from "@/lib/voice/speak";

/** Yellow invitation to the Challenger mode, shown at the top of the journey screens (CHA-01). */
export function ChallengerButton() {
  const router = useRouter();
  const language = useStoredLanguage();

  // Says the invitation out loud first, then opens the Challenger screen.
  async function open() {
    unlockSound();
    if (language) await speak("challenger-invite", language);
    else await speakText(voicePhrases["challenger-invite"]);
    router.push("/challenger");
  }

  return (
    <button
      type="button"
      onClick={() => void open()}
      className="flex min-h-touch items-center gap-sm rounded-control bg-highlight px-md text-hint font-bold text-on-highlight"
    >
      <StarIcon />
      Gagner des points
    </button>
  );
}
