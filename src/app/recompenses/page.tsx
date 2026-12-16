"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageShell } from "@/components/ui/page-shell";
import { AppHeader } from "@/features/challenger/app-header";
import { useChallengerProfile } from "@/features/challenger/challenger";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { RewardsView } from "@/features/rewards/rewards-view";

/** Rewards of a signed-in person: exchange points for credit or data. Silent. */
export default function RewardsPage() {
  const router = useRouter();
  const language = useStoredLanguage();
  const { mode } = useChallengerProfile();

  useEffect(() => {
    // undefined means not known yet (hydration): only a real "none" leads back to the language.
    if (language === null) router.replace("/langue");
  }, [language, router]);

  // Not signed in: the sign-in screen.
  useEffect(() => {
    if (mode === "simple") router.replace("/challenger");
  }, [mode, router]);

  if (!language || mode !== "challenger") return null;

  return (
    <PageShell width="wide">
      <AppHeader back={{ href: "/challenger" }} title="Récompenses" hidePoints />
      <main className="flex flex-1 flex-col">
        <RewardsView />
      </main>
    </PageShell>
  );
}
