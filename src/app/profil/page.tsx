"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { PlayIcon } from "@/components/ui/icons";
import { PageShell } from "@/components/ui/page-shell";
import { AppHeader } from "@/features/challenger/app-header";
import { useChallengerProfile } from "@/features/challenger/challenger";
import { deleteAccountDone } from "@/features/challenger/delete-account";
import { ProfileView } from "@/features/challenger/profile-view";
import { useStoredLanguage } from "@/features/contributor/contributor";

/** Profile of a signed-in person: personal information, contact, language, dark mode, sign out, delete account. Silent. */
export default function ProfilePage() {
  const router = useRouter();
  const language = useStoredLanguage();
  const { mode } = useChallengerProfile();
  // Set just before the phone is wiped: the wipe would otherwise send the person away before reading the confirmation.
  const [deleted, setDeleted] = useState(false);

  // Next.js keeps the state of a page that was left: the confirmation must not be there on the next visit.
  useLayoutEffect(() => () => setDeleted(false), []);

  useEffect(() => {
    if (deleted) return;
    // undefined means not known yet (hydration): only a real "none" leads back to the language.
    if (language === null) router.replace("/langue");
  }, [deleted, language, router]);

  // Not signed in: the sign-in screen.
  useEffect(() => {
    if (deleted) return;
    if (mode === "simple") router.replace("/challenger");
  }, [deleted, mode, router]);

  if (deleted && mode !== "challenger") {
    return (
      <PageShell>
        <main className="flex flex-1 flex-col justify-center gap-md">
          <p role="status" className="text-center text-hint font-semibold">
            {deleteAccountDone}
          </p>
          <BigButton
            tone="primary"
            shape="main"
            icon={<PlayIcon />}
            label="Revenir à l'accueil"
            onClick={() => router.replace("/")}
          />
        </main>
      </PageShell>
    );
  }

  if (!language || mode !== "challenger") return null;

  return (
    <PageShell width="wide">
      <AppHeader title="Mon profil" hidePoints />
      <main className="flex flex-1 flex-col">
        <ProfileView language={language} onDeleted={() => setDeleted(true)} />
      </main>
    </PageShell>
  );
}
