"use client";

import Link from "next/link";
import { BackIcon } from "@/components/ui/icons";
import { BrandLogo } from "@/components/ui/brand-logo";
import { ChallengerButton } from "@/features/challenger/challenger-button";
import { useChallengerProfile } from "@/features/challenger/challenger";
import { PointsPill } from "@/features/challenger/points-pill";
import { InstallHeaderButton } from "@/features/install/install-button";

type AppHeaderProps = {
  /** A back button replaces the brand name; give a link or an action. */
  back?: { href: string } | { onClick: () => void };
  /** Title next to the back button. */
  title?: string;
  /** Hides the points on the right (the personal space already shows them). */
  hidePoints?: boolean;
  /** Hides the logo on the left (the start screen already shows it large). */
  hideBrand?: boolean;
  /** Hides the whole header on the web: the screen then carries its own back button (BackButton). */
  hideOnWeb?: boolean;
};

const backClasses =
  "flex size-touch shrink-0 items-center justify-center rounded-control bg-surface text-text";

/** The round back button, as a link or an action. */
export function BackButton({ back }: { back: { href: string } | { onClick: () => void } }) {
  return "href" in back ? (
    <Link href={back.href} aria-label="Retour" className={backClasses}>
      <BackIcon />
    </Link>
  ) : (
    <button type="button" onClick={back.onClick} aria-label="Retour" className={backClasses}>
      <BackIcon />
    </button>
  );
}

/**
 * Same header on every screen of the phone: the logo or a back button on the left,
 * the points of the person (or the invitation to earn some) on the right.
 * On the web the navbar carries the logo and the points: only the back button
 * and the title stay.
 */
export function AppHeader({ back, title, hidePoints, hideBrand, hideOnWeb }: AppHeaderProps) {
  const { mode } = useChallengerProfile();
  return (
    <header
      className={`relative flex min-h-touch w-full items-center justify-between gap-sm ${back || title ? "" : "web:hidden"} ${hideOnWeb ? "web:hidden" : ""}`}
    >
      <div className={`flex items-center gap-sm ${back || title || hideBrand ? "min-w-0" : "shrink-0"}`}>
        {back ? (
          <BackButton back={back} />
        ) : title || hideBrand ? null : (
          <span className="web:hidden">
            <BrandLogo variant="wordmark" />
          </span>
        )}
        {title && <h1 className="truncate text-title font-bold">{title}</h1>}
      </div>
      {hidePoints || mode === "loading" ? null : (
        // The web navbar already shows the points or the invitation.
        <span className="flex min-w-0 items-center gap-sm web:hidden">
          <InstallHeaderButton />
          {mode === "challenger" ? <PointsPill /> : <ChallengerButton />}
        </span>
      )}
    </header>
  );
}
