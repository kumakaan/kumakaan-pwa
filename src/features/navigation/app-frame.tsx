"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { InstallPopup } from "@/features/install/install-popup";
import { hasTabs, TabBar } from "@/features/navigation/tab-bar";
import { SiteFooter } from "@/features/navigation/site-footer";
import { WebNavbar } from "@/features/navigation/web-navbar";

/**
 * Frame of every screen. The screen scrolls by itself and the tabs never
 * scroll with it, so nothing (fields, buttons) can end up behind them.
 * Phone (below 768px): screen above, tabs below. Web: floating navbar on top
 * of the screen, no tabs.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const tabs = hasTabs(usePathname());
  return (
    <div className="flex h-screen flex-col supports-[height:1dvh]:h-dvh">
      <div
        data-tabs={tabs ? "" : undefined}
        className="kk-screen flex min-w-0 flex-1 flex-col overflow-y-auto"
      >
        <WebNavbar />
        {children}
        <SiteFooter />
      </div>
      <InstallPopup />
      <TabBar />
    </div>
  );
}
