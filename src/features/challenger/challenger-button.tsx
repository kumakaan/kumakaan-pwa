"use client";

import Link from "next/link";
import { StarIcon } from "@/components/ui/icons";

/**
 * Gold pill inviting to the Challenger mode, shown to a person without an account (CHA-01).
 * It opens the Challenger screen at once, without a voice: the person who taps it already chose to.
 * Once signed in, PointsPill takes its place.
 */
export function ChallengerButton() {
  return (
    <Link
      href="/challenger"
      className="flex min-h-touch shrink-0 items-center gap-sm whitespace-nowrap rounded-pill bg-accent px-md text-hint font-semibold text-on-accent"
    >
      <StarIcon />
      <span className="web:max-wide:sr-only">Gagner des points</span>
    </Link>
  );
}
