"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EarIcon, MicIcon, StarIcon } from "@/components/ui/icons";

const tabs: { href: string; label: string; icon: ReactNode }[] = [
  { href: "/mission", label: "Parler", icon: <MicIcon /> },
  { href: "/ecouter", label: "Écouter", icon: <EarIcon /> },
  { href: "/challenger", label: "Mes points", icon: <StarIcon /> },
];

/**
 * Bottom navigation of the app screens. The first journey (start, language,
 * consent) has none. The active tab differs by color, by a bar above it and
 * by a bolder word, never by color alone.
 */
export function TabBar() {
  const pathname = usePathname();
  if (!tabs.some((tab) => tab.href === pathname)) return null;
  return (
    <nav
      aria-label="Menu"
      className="kk-safe-bottom sticky bottom-none z-10 w-full border-t border-border bg-background"
    >
      <ul className="mx-auto flex w-full max-w-content">
        {tabs.map((tab) => {
          const active = tab.href === pathname;
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-key flex-col items-center justify-center gap-xs border-t-4 text-caption ${
                  active ? "border-primary font-bold text-primary" : "border-transparent font-semibold text-muted"
                }`}
              >
                {tab.icon}
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
