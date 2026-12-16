"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EarIcon, LanguageIcon, MicIcon } from "@/components/ui/icons";
import { useChallengerProfile } from "@/features/challenger/challenger";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { InstallTabButton } from "@/features/install/install-button";

const screens: { href: string; label: string; icon: ReactNode }[] = [
  { href: "/mission", label: "Parler", icon: <MicIcon /> },
  { href: "/ecouter", label: "Écouter", icon: <EarIcon /> },
];

/** Screens that keep the tabs without being in them: the points, reached by the gold button of the header. */
const otherTabScreens = ["/challenger"];

/** The screens of the menu, shared by the tabs of the phone and the navbar of the web. */
export const menuScreens = screens;

/** True on the screens that have the tabs: the first journey (start, language, consent) has none. */
export function hasTabs(pathname: string): boolean {
  return screens.some((screen) => screen.href === pathname) || otherTabScreens.includes(pathname);
}

/** Shared look of the tabs (links and the install button). */
const tabClasses =
  "flex min-h-key flex-col items-center justify-center gap-xs truncate border-t-4 px-xs text-caption";

/**
 * Bottom navigation of the phone (below 768px; the web has the navbar at the
 * top). After the screens, a tab shows the language in use and leads to the
 * language choice, then an "Installer" tab while the app is not installed. The active tab differs by color, by a bar above it and by a bolder
 * word, never by color alone.
 */
export function TabBar() {
  const pathname = usePathname();
  const language = useStoredLanguage();
  const { mode } = useChallengerProfile();
  if (!hasTabs(pathname)) return null;
  // Listening is for signed-in people only.
  const visibleScreens = screens.filter((screen) => screen.href !== "/ecouter" || mode === "challenger");
  const tabs = [...visibleScreens, { href: "/langue", label: language?.label ?? "Langue", icon: <LanguageIcon /> }];
  return (
    <nav
      aria-label="Menu"
      className="kk-safe-bottom relative z-10 w-full shrink-0 border-t border-border bg-background web:hidden"
    >
      <ul className="mx-auto flex w-full max-w-content">
        {tabs.map((tab) => {
          const active = tab.href === pathname;
          return (
            <li key={tab.href} className="min-w-0 flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                aria-label={tab.href === "/langue" ? `Langue : ${tab.label}. Changer de langue` : undefined}
                className={`${tabClasses} ${active ? "border-primary font-bold text-primary" : "border-transparent font-semibold text-muted"}`}
              >
                {tab.icon}
                <span className="max-w-full truncate">{tab.label}</span>
              </Link>
            </li>
          );
        })}
        <InstallTabButton className={`${tabClasses} w-full border-transparent font-semibold text-muted`} />
      </ul>
    </nav>
  );
}
