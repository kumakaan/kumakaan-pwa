"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LanguageIcon, UserIcon } from "@/components/ui/icons";
import { BrandLogo } from "@/components/ui/brand-logo";
import { ChallengerButton } from "@/features/challenger/challenger-button";
import { PointsPill } from "@/features/challenger/points-pill";
import { useChallengerProfile } from "@/features/challenger/challenger";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { menuScreens } from "@/features/navigation/tab-bar";

const linkClasses =
  "flex min-h-touch items-center gap-sm whitespace-nowrap px-sm text-hint font-semibold wide:px-md";

/**
 * Navbar of the web (768px and more; below 1024px the icons and the long label are dropped to fit): floating at the top, detached from the
 * edges, same width as the content. Logo on the left; on the right the screens
 * (Écouter only once signed in), Profil (signed in only), the language in use
 * (always there, leads to the language choice), then one gold button: "Mes points"
 * once signed in, "Gagner des points" before. The menu has no separate points
 * link: that button leads there. The phone has the tabs at the bottom instead.
 */
export function WebNavbar() {
  const pathname = usePathname();
  const language = useStoredLanguage();
  const { mode } = useChallengerProfile();
  return (
    <div className="sticky top-none z-10 hidden px-md pt-md web:block">
      <nav
        aria-label="Menu"
        className="relative mx-auto flex w-full max-w-wide items-center gap-md rounded-card border border-border bg-background px-md py-sm shadow-sm"
      >
        <Link href="/" aria-label="Accueil" className="inline-flex min-h-touch shrink-0 items-center">
          <BrandLogo variant="wordmark" />
        </Link>
        <ul className="ml-auto flex items-center gap-xs">
          {language &&
            menuScreens
              .filter((screen) => screen.href !== "/ecouter" || mode === "challenger")
              .map((screen) => {
              const active = screen.href === pathname;
              return (
                <li key={screen.href}>
                  <Link
                    href={screen.href}
                    aria-current={active ? "page" : undefined}
                    className={`${linkClasses} rounded-control ${active ? "bg-primary-soft font-bold text-primary" : "text-muted"}`}
                  >
                    <span className="max-wide:hidden">{screen.icon}</span>
                    {screen.label}
                  </Link>
                </li>
              );
            })}
        </ul>
        {language && (
          <Link
            href="/langue"
            aria-label={`Langue : ${language.label}. Changer de langue`}
            className={`${linkClasses} rounded-pill border border-border-strong text-text`}
          >
            <LanguageIcon />
            {language.label}
          </Link>
        )}
        {mode === "challenger" && (
          <Link
            href="/profil"
            aria-current={pathname === "/profil" ? "page" : undefined}
            className={`${linkClasses} rounded-control ${pathname === "/profil" ? "bg-primary-soft font-bold text-primary" : "text-muted"}`}
          >
            <span className="max-wide:hidden">
              <UserIcon />
            </span>
            Profil
          </Link>
        )}
        {mode === "loading" ? null : mode === "challenger" ? <PointsPill /> : <ChallengerButton />}
      </nav>
    </div>
  );
}
