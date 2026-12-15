"use client";

import Link from "next/link";
import { BackIcon } from "@/components/ui/icons";
import { BrandLogo } from "@/components/ui/brand-logo";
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
  /** Hides the logo on the left (the start screen already shows it large). */
  hideBrand?: boolean;
};

const backClasses =
  "flex size-touch shrink-0 items-center justify-center rounded-control bg-surface text-text";

/**
 * Same header on every screen of the phone: the logo or a back button on the left,
 * the points of the person (or the invitation to earn some) on the right.
 * On the web the navbar carries the logo and the points: only the back button
 * and the title stay.
 */
export function AppHeader({ back, title, hidePoints, hideBrand }: AppHeaderProps) {
  const { mode } = useChallengerProfile();
  return (
    <header
      className={`flex min-h-touch w-full items-center justify-between gap-sm ${back || title ? "" : "web:hidden"}`}
    >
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
        ) : title || hideBrand ? null : (
          <span className="web:hidden">
            <BrandLogo variant="wordmark" />
          </span>
        )}
        {title && <h1 className="truncate text-title font-bold">{title}</h1>}
      </div>
      {hidePoints || mode === "loading" ? null : (
        // The web navbar already shows the points or the invitation.
        <span className="web:hidden">{mode === "challenger" ? <PointsPill /> : <ChallengerButton />}</span>
      )}
    </header>
  );
}
