"use client";

import Link from "next/link";
import { StarIcon } from "@/components/ui/icons";

/**
 * Pale gold pill inviting to the Challenger mode, shown to a person without an account (CHA-01).
 * It opens the Challenger screen at once, without a voice: the person who taps it already chose to.
 * Once signed in, PointsPill takes its place.
 */
export function ChallengerButton() {
  return (
    <Link
      href="/challenger"
      className="flex min-h-touch min-w-0 items-center gap-xs rounded-pill bg-accent-soft px-md text-start text-caption font-semibold text-text web:shrink-0 web:gap-sm web:whitespace-nowrap web:text-hint"
    >
      <span className="flex shrink-0 text-accent-text">
        <StarIcon />
      </span>
      <span className="web:max-wide:sr-only">Gagner des points</span>
    </Link>
  );
}
