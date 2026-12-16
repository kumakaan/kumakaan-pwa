"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageShell } from "@/components/ui/page-shell";
import { AppHeader } from "@/features/challenger/app-header";
import { useChallengerProfile } from "@/features/challenger/challenger";
import { ProfileView } from "@/features/challenger/profile-view";
import { useStoredLanguage } from "@/features/contributor/contributor";

/** Profile of a signed-in person: personal information, contact, language, dark mode, sign out, delete account. Silent. */
export default function ProfilePage() {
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
      <AppHeader title="Mon profil" hidePoints />
      <main className="flex flex-1 flex-col">
        <ProfileView language={language} />
      </main>
    </PageShell>
  );
}
