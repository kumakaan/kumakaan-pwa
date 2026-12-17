"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { BigButton } from "@/components/ui/big-button";
import {
  CalendarIcon,
  LanguageIcon,
  MapPinIcon,
  PhoneIcon,
  RetryIcon,
  UserIcon,
} from "@/components/ui/icons";
import type { Language } from "@/config/languages";
import { useChallengerProfile } from "@/features/challenger/challenger";
import { useDeleteAccount } from "@/features/challenger/delete-account-panel";
import {
  emptyDraft,
  loadProfileOptions,
  readProfile,
  type ProfileChoice,
  type ProfileDraft,
  type ProfileOptions,
} from "@/features/challenger/profile";
import { ProfileStep } from "@/features/challenger/profile-step";
import { useSignOut } from "@/features/challenger/sign-out-panel";
import { ThemeSwitch } from "@/features/theme/theme-switch";

/** One line of the list: icon, small label, value, and an optional action on the right. */
function Row({
  icon,
  label,
  action,
  children,
}: {
  icon: ReactNode;
  label: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="flex min-h-key items-center gap-sm px-md py-sm">
      {icon}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-hint text-muted">{label}</span>
        <span className="text-hint font-semibold">{children}</span>
      </span>
      {action}
    </li>
  );
}

function labelOf(list: ProfileChoice[] | undefined, code: string): string {
  if (!code) return "Non renseigné";
  return list?.find((choice) => choice.code === code)?.label ?? "Non renseigné";
}

type Loaded = { draft: ProfileDraft; options: ProfileOptions | null };

/**
 * "Mon profil": the personal information (name, age, gender, region, editable in a few big steps),
 * the contact, the language, the dark mode, then sign out and delete account.
 */
export function ProfileView({ language, onDeleted }: { language: Language; onDeleted: () => void }) {
  const { contact } = useChallengerProfile();
  const signOut = useSignOut();
  const deleteAccount = useDeleteAccount(onDeleted);
  const [loaded, setLoaded] = useState<Loaded | "loading" | "offline">("loading");
  const [editing, setEditing] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [profile, options] = await Promise.all([readProfile(), loadProfileOptions()]);
      if (cancelled) return;
      setLoaded(profile ? { draft: profile.draft, options } : "offline");
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (loaded === "loading") return null;

  if (editing && loaded !== "offline") {
    return (
      <ProfileStep
        initial={loaded.draft}
        editing={{ onCancel: () => setEditing(false) }}
        onDone={(name) => {
          setLoaded({ ...loaded, draft: { ...loaded.draft, name } });
          setEditing(false);
          // Read again: the other answers were changed in the steps.
          setAttempt((count) => count + 1);
        }}
      />
    );
  }

  const draft = loaded === "offline" ? emptyDraft : loaded.draft;
  const options = loaded === "offline" ? undefined : (loaded.options ?? undefined);

  return (
    <div className="flex flex-1 flex-col gap-md">
      {loaded === "offline" && (
        <div className="flex flex-col gap-md">
          <p role="alert" className="text-center text-hint font-semibold text-error-text">
            Pas de connexion. Vos informations n&apos;ont pas pu s&apos;afficher. Réessayez quand le réseau revient.
          </p>
          <BigButton
            tone="primary"
            shape="wide"
            icon={<RetryIcon />}
            label="Réessayer"
            onClick={() => {
              setLoaded("loading");
              setAttempt((count) => count + 1);
            }}
          />
        </div>
      )}

      <div className="flex flex-col gap-md web:grid web:grid-cols-2 web:content-start web:items-start web:gap-lg">
        <section aria-label="Mes informations" className="flex flex-col gap-sm">
          <h2 className="text-label font-bold">Mes informations</h2>
          <ul className="divide-y divide-border rounded-card border border-border">
            <Row icon={<UserIcon />} label="Nom">
              {draft.name || "Non renseigné"}
            </Row>
            <Row icon={<CalendarIcon />} label="Âge">
              {labelOf(options?.ageRanges, draft.ageRange)}
            </Row>
            <Row icon={<UserIcon />} label="Genre">
              {labelOf(options?.genders, draft.gender)}
            </Row>
            <Row icon={<MapPinIcon />} label="Région">
              {labelOf(options?.regions, draft.region)}
            </Row>
          </ul>
          {loaded !== "offline" && (
            <BigButton
              // One strong action at a time: "Modifier" steps back while a confirmation is open.
              tone={signOut.open || deleteAccount.open ? "light" : "primary"}
              shape="wide"
              icon={<UserIcon />}
              label="Modifier"
              onClick={() => setEditing(true)}
            />
          )}
        </section>

        <div className="flex flex-col gap-md">
          <ul className="divide-y divide-border rounded-card border border-border">
            {contact && (
              <Row icon={<PhoneIcon />} label="Contact">
                {contact}
              </Row>
            )}
            <Row
              icon={<LanguageIcon />}
              label="Langue"
              action={
                <Link
                  href="/langue"
                  className="flex min-h-touch items-center text-hint font-semibold text-primary underline"
                >
                  Changer
                </Link>
              }
            >
              {language.label}
            </Row>
            <li className="flex min-h-key items-center px-md">
              <ThemeSwitch />
            </li>
          </ul>

          <div className="flex justify-center gap-md">
            {signOut.trigger}
            {deleteAccount.trigger}
          </div>
          {signOut.panel}
          {deleteAccount.panel}
        </div>
      </div>
    </div>
  );
}
