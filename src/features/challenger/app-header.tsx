"use client";

import Link from "next/link";
import { BackIcon } from "@/components/ui/icons";
import { WavePattern } from "@/components/ui/waves";
import { ChallengerButton } from "@/features/challenger/challenger-button";
import { useChallengerProfile } from "@/features/challenger/challenger";
import { PointsPill } from "@/features/challenger/points-pill";

type AppHeaderProps = {
  /** A back button replaces the brand name; give a link or an action. */
  back?: { href: string } | { onClick: () => void };
  /** Title next to the back button. */
  title?: string;
  /** Hides the points on the right (the personal space already shows them). */
  hidePoints?: boolean;
};

const backClasses =
  "flex size-touch shrink-0 items-center justify-center rounded-control bg-surface text-text";

/**
 * Same header on every screen: the brand waves or a back button on the left,
 * the points of the person (or the invitation to earn some) on the right.
 */
export function AppHeader({ back, title, hidePoints }: AppHeaderProps) {
  const { mode } = useChallengerProfile();
  return (
    <header className="flex min-h-touch w-full items-center justify-between gap-sm">
      <div className="flex min-w-0 items-center gap-sm">
        {back ? (
          "href" in back ? (
            <Link href={back.href} aria-label="Retour" className={backClasses}>
              <BackIcon />
            </Link>
          ) : (
            <button type="button" onClick={back.onClick} aria-label="Retour" className={backClasses}>
              <BackIcon />
            </button>
          )
        ) : title ? null : (
          <WavePattern />
        )}
        {title && <h1 className="truncate text-title font-bold">{title}</h1>}
      </div>
      {hidePoints || mode === "loading" ? null : mode === "challenger" ? (
        <PointsPill />
      ) : (
        <ChallengerButton />
      )}
    </header>
  );
}
