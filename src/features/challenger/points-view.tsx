"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { BigButton } from "@/components/ui/big-button";
import { IconButton } from "@/components/ui/icon-button";
import {
  CheckIcon,
  ClockIcon,
  EarIcon,
  FlameIcon,
  LanguageIcon,
  LargeIcon,
  MicIcon,
  RetryIcon,
  SpeakerIcon,
  StarIcon,
  TimerIcon,
  UserIcon,
} from "@/components/ui/icons";
import type { Language } from "@/config/languages";
import { voicePhrases } from "@/config/voice";
import {
  pointsSentence,
  useChallengerProfile,
  usePoints,
  type Points,
} from "@/features/challenger/challenger";
import { spokenTimeLabel, statsSentence, useStats, type Stats } from "@/features/challenger/stats";
import { useDeleteAccount } from "@/features/challenger/delete-account-panel";
import { useSignOut } from "@/features/challenger/sign-out-panel";
import { ThemeSwitch } from "@/features/theme/theme-switch";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

type PointsViewProps = {
  language: Language;
  /** Set right after the account was created: the welcome is said first. */
  justJoined: { joinedExistingAccount: boolean } | null;
  /** Name given to the account, to greet the person; null when unknown. */
  name?: string | null;
};

function isEmpty(points: Points): boolean {
  return points.confirmedPoints === 0 && points.pendingPoints === 0 && points.streakDays === 0;
}

function pointsLabel(count: number): string {
  return count > 1 ? "points" : "point";
}

/** One line of the profile list: icon, small label, value. */
function ProfileRow({
  icon,
  label,
  action,
  children,
}: {
  icon: ReactNode;
  label: string;
  /** Optional link on the right, such as "Changer". */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="flex min-h-key items-center gap-sm px-md py-sm">
      {icon}
      <span className="flex flex-1 flex-col">
        <span className="text-hint text-muted">{label}</span>
        <span className="text-hint font-semibold">{children}</span>
      </span>
      {action}
    </li>
  );
}

/** One figure of the contribution: icon, big number, short label. */
function StatTile({ icon, value, label, note }: { icon: ReactNode; value: string; label: string; note?: string }) {
  return (
    <li className="flex flex-col gap-xs rounded-card border border-border bg-background p-md">
      <span className="text-active">{icon}</span>
      <p className="text-title font-bold">{value}</p>
      <p className="text-hint text-muted">{label}</p>
      {note && <p className="text-hint font-semibold text-accent-text">{note}</p>}
    </li>
  );
}

/** What the person gave so far (GET /me/stats): voices sent and validated, time spoken, voices listened to. */
function StatsSection({ stats }: { stats: Stats }) {
  const sent = stats.recordings;
  const validated = stats.recordingsValidated;
  const listened = stats.validationsGiven;
  return (
    <section aria-label="Ma contribution" className="flex flex-col gap-sm">
      <h2 className="text-label font-bold">Ma contribution</h2>
      <ul className="grid grid-cols-2 gap-md">
        <StatTile icon={<MicIcon />} value={String(sent)} label={sent > 1 ? "voix envoyées" : "voix envoyée"} />
        <StatTile
          icon={<CheckIcon />}
          value={String(validated)}
          label={validated > 1 ? "voix validées" : "voix validée"}
          note={stats.recordingsPending > 0 ? `${stats.recordingsPending} en attente` : undefined}
        />
        <StatTile icon={<EarIcon />} value={String(listened)} label={listened > 1 ? "voix écoutées" : "voix écoutée"} />
        <StatTile icon={<TimerIcon />} value={spokenTimeLabel(stats.minutesRecorded)} label="de voix donnée" />
      </ul>
    </section>
  );
}

/** Personal space (D52): points, points waiting, streak and its bonus (kept apart, never added to the total), contact, language, dark mode. */
export function PointsView({ language, justJoined, name }: PointsViewProps) {
  const router = useRouter();
  const voice = useScreenVoice();
  const { points, status, reload } = usePoints();
  const { contact } = useChallengerProfile();
  const stats = useStats();
  const signOut = useSignOut();
  const deleteAccount = useDeleteAccount();
  const hasPoints = points !== null && !isEmpty(points);

  // Say the welcome once, then the points as soon as they are known.
  const joined = justJoined?.joinedExistingAccount;
  const welcomed = useRef(false);
  const known = points !== null;
  const pointsKey = points ? JSON.stringify(points) : "";
  useEffect(() => {
    if (!known) return;
    let cancelled = false;
    void (async () => {
      if (justJoined && !welcomed.current) {
        welcomed.current = true;
        if ((await voice.auto.speak("challenger-welcome", language)) === "cancelled" || cancelled) return;
        if (joined && ((await voice.auto.speak("challenger-linked", language)) === "cancelled" || cancelled)) return;
      }
      if (points && hasPoints) await voice.auto.speakText(pointsSentence(points));
      else await voice.auto.speak("challenger-no-points", language);
    })();
    return () => {
      cancelled = true;
      voice.stop();
    };
    // Said again only when the numbers change, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known, pointsKey, language]);

  if (!points) {
    // Nothing known yet: wait for the answer, or guide when there is no connection.
    if (status === "loading") return null;
    return (
      <div className="flex flex-1 flex-col justify-center gap-md">
        <p role="alert" className="text-center text-hint font-semibold text-error-text">
          {voicePhrases["judge-offline"]}
        </p>
        <BigButton tone="primary" shape="main" icon={<RetryIcon />} label="Réessayer" onClick={reload} />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-md">
      {name && <p className="text-center text-label font-bold">Bonjour {name}</p>}
      {justJoined && (
        <p role="status" className="text-center text-hint font-bold text-success-text">
          {voicePhrases["challenger-welcome"]}
          {joined && ` ${voicePhrases["challenger-linked"]}`}
        </p>
      )}
      {status === "stale" && (
        <p role="status" className="text-center text-hint text-muted">
          En attente de mise à jour : voici vos derniers points connus.
        </p>
      )}

      <div className="flex flex-1 flex-col gap-md web:grid web:grid-cols-2 web:content-start web:items-start web:gap-lg">
        <div className="flex flex-col gap-md">
          <section
            aria-label="Mes points"
            className="flex flex-col items-center gap-sm rounded-card border border-border bg-background p-lg text-center"
          >
            <span className="flex size-key items-center justify-center rounded-full bg-accent text-on-accent motion-safe:animate-pop">
              <LargeIcon>
                <StarIcon />
              </LargeIcon>
            </span>
            <p className="text-display font-bold text-accent-text">{points.confirmedPoints}</p>
            <p className="text-hint font-semibold">
              {pointsLabel(points.confirmedPoints)} {points.confirmedPoints > 1 ? "confirmés" : "confirmé"}
            </p>
            {hasPoints ? (
              points.streakDays > 1 && (
                <p className="text-hint text-muted">Bravo, {points.streakDays} jours de suite !</p>
              )
            ) : (
              <p role="status" className="text-hint text-muted">
                {voicePhrases["challenger-no-points"]}
              </p>
            )}
          </section>

          <div className="grid grid-cols-2 gap-md">
            <section
              aria-label="Points en attente"
              className="flex flex-col gap-xs rounded-card border border-border bg-background p-md"
            >
              <span className="text-muted">
                <ClockIcon />
              </span>
              <p className="text-title font-bold">{points.pendingPoints}</p>
              <p className="text-hint text-muted">{pointsLabel(points.pendingPoints)} en attente</p>
            </section>
            <section
              aria-label="Ma série"
              className="flex flex-col gap-xs rounded-card border border-border bg-background p-md"
            >
              <span className="text-accent-text">
                <FlameIcon />
              </span>
              <p className="text-title font-bold">{points.streakDays}</p>
              <p className="text-hint text-muted">{points.streakDays > 1 ? "jours" : "jour"} de suite</p>
            </section>
          </div>
          {points.streakBonusPoints > 0 && (
            <p className="text-center text-hint text-muted">
              + {points.streakBonusPoints} {pointsLabel(points.streakBonusPoints)} de bonus pour votre série,
              en plus du total
            </p>
          )}
          {stats && <StatsSection stats={stats} />}
        </div>

        <div className="flex flex-col gap-md">
          <ul className="divide-y divide-border rounded-card border border-border">
            {contact && (
              <ProfileRow icon={<UserIcon />} label="Contact">
                {contact}
              </ProfileRow>
            )}
            <ProfileRow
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
            </ProfileRow>
            <li className="flex min-h-key items-center px-md">
              <ThemeSwitch />
            </li>
          </ul>

          {/* Phone: the main action above, the three icons under it. Web: one row, main on the left. */}
          <div className="flex flex-col gap-md web:flex-row web:items-center">
            <button
              type="button"
              onClick={() => router.push("/mission")}
              className="flex min-h-main w-full items-center justify-center gap-sm whitespace-nowrap rounded-action bg-primary px-md text-label font-bold text-on-primary web:min-h-touch web:flex-1"
            >
              <MicIcon />
              Enregistrer une voix
            </button>
            <div className="flex justify-center gap-md">
              {hasPoints && (
                <IconButton
                  icon={<SpeakerIcon />}
                  label="Réécouter mes chiffres"
                  onClick={() =>
                    void voice.manual.speakText([pointsSentence(points), stats ? statsSentence(stats) : ""].join(" ").trim())
                  }
                />
              )}
              {signOut.trigger}
              {deleteAccount.trigger}
            </div>
          </div>
          {signOut.panel}
          {deleteAccount.panel}
        </div>
      </div>
    </div>
  );
}
