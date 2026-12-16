"use client";

import { useRouter } from "next/navigation";
import { StarIcon } from "@/components/ui/icons";
import { voicePhrases } from "@/config/voice";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { useScreenVoice } from "@/features/voice/use-screen-voice";
import { unlockSound } from "@/lib/voice/speak";

/** Gold pill inviting to the Challenger mode, shown in the header of the journey screens (CHA-01). */
export function ChallengerButton() {
  const router = useRouter();
  const voice = useScreenVoice();
  const language = useStoredLanguage();

  // Says the invitation out loud first, then opens the Challenger screen.
  async function open() {
    unlockSound();
    const result = language
      ? await voice.auto.speak("challenger-invite", language)
      : await voice.auto.speakText(voicePhrases["challenger-invite"]);
    // Cancelled by a screen change: do not drag the person to the Challenger screen.
    if (result === "cancelled") return;
    router.push("/challenger");
  }

  return (
    <button
      type="button"
      onClick={() => void open()}
      className="flex min-h-touch min-w-0 items-center gap-sm rounded-pill bg-accent px-md text-start text-caption font-semibold text-on-accent web:shrink-0 web:whitespace-nowrap web:text-hint"
    >
      <StarIcon />
      <span className="web:max-wide:sr-only">Gagner des points</span>
    </button>
  );
}
