"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { BigButton } from "@/components/ui/big-button";
import { FlameIcon, MicIcon, RetryIcon, SpeakerIcon } from "@/components/ui/icons";
import type { Language } from "@/config/languages";
import { voicePhrases } from "@/config/voice";
import { pointsSentence, usePoints, type Points } from "@/features/challenger/challenger";
import { speak, speakText, stopSpeaking } from "@/lib/voice/speak";

type PointsViewProps = {
  language: Language;
  /** Set right after the account was created: the welcome is said first. */
  justJoined: { joinedExistingAccount: boolean } | null;
};

function isEmpty(points: Points): boolean {
  return points.confirmedPoints === 0 && points.pendingPoints === 0 && points.streakDays === 0;
}

function pointsLabel(count: number): string {
  return count > 1 ? "points" : "point";
}

/** Points step: total, points waiting, streak and its bonus (kept apart, never added to the total). */
export function PointsView({ language, justJoined }: PointsViewProps) {
  const { points, status, reload } = usePoints();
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
        await speak("challenger-welcome", language);
        if (cancelled) return;
        if (joined) await speak("challenger-linked", language);
        if (cancelled) return;
      }
      if (points && hasPoints) await speakText(pointsSentence(points));
      else await speak("challenger-no-points", language);
    })();
    return () => {
      cancelled = true;
      stopSpeaking();
    };
    // Said again only when the numbers change, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known, pointsKey, language]);

  if (!points) {
    // Nothing known yet: wait for the answer, or guide when there is no connection.
    if (status === "loading") return null;
    return (
      <div className="flex flex-1 flex-col justify-center gap-md">
        <p role="alert" className="text-center text-hint">
          {voicePhrases["judge-offline"]}
        </p>
        <BigButton tone="primary" shape="wide" icon={<RetryIcon />} label="Réessayer" onClick={reload} />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-md">
      {justJoined && (
        <p role="status" className="text-center text-hint font-bold">
          {voicePhrases["challenger-welcome"]}
          {joined && ` ${voicePhrases["challenger-linked"]}`}
        </p>
      )}
      {status === "stale" && (
        <p role="status" className="text-center text-hint text-muted">
          En attente de mise à jour : voici vos derniers points connus.
        </p>
      )}
      {hasPoints ? (
        <>
          <section aria-label="Mes points" className="flex flex-col items-center gap-xs">
            <p className="text-title font-bold">
              {points.confirmedPoints}{" "}
              <span className="text-label">{pointsLabel(points.confirmedPoints)}</span>
            </p>
            {points.pendingPoints > 0 && (
              <p className="text-hint text-muted">
                {points.pendingPoints} {pointsLabel(points.pendingPoints)} en attente
              </p>
            )}
          </section>
          {points.streakDays > 0 && (
            <section aria-label="Ma série" className="flex flex-col items-center gap-xs">
              <p className="flex items-center gap-sm text-label font-bold">
                <FlameIcon />
                {points.streakDays} {points.streakDays > 1 ? "jours" : "jour"} de suite
              </p>
              {points.streakBonusPoints > 0 && (
                <p className="text-hint text-muted">
                  En plus : {points.streakBonusPoints} {pointsLabel(points.streakBonusPoints)} de bonus
                </p>
              )}
            </section>
          )}
          <button
            type="button"
            onClick={() => void speakText(pointsSentence(points))}
            className="flex min-h-touch items-center justify-center gap-sm self-center rounded-control px-md text-hint font-bold"
          >
            <SpeakerIcon />
            Réécouter mes points
          </button>
        </>
      ) : (
        <>
          <p role="status" className="text-center text-hint">
            {voicePhrases["challenger-no-points"]}
          </p>
          <Link
            href="/mission"
            className="flex h-mic w-full flex-col items-center justify-center gap-xs rounded-action bg-primary text-label font-bold text-on-primary"
          >
            <MicIcon />
            Enregistrer une voix
          </Link>
        </>
      )}
    </div>
  );
}
