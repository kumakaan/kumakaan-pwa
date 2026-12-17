"use client";

import { useCallback, useEffect, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { MicIcon, RetryIcon, StarIcon } from "@/components/ui/icons";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

type Board = components["schemas"]["LeaderboardOut"];
type Period = "week" | "all";

const periods: { value: Period; label: string }[] = [
  { value: "week", label: "Cette semaine" },
  { value: "all", label: "Depuis le début" },
];

type BoardState = { status: "loading" } | { status: "error" } | { status: "ready"; board: Board };

/** Ranking of the signed-in people (GET /me/leaderboard) for one period, with a way to ask again. */
function useLeaderboard(period: Period): { state: BoardState; reload: () => void } {
  const [result, setResult] = useState<{ period: Period; state: BoardState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let next: BoardState;
      try {
        const { data } = await api.GET("/api/v1/me/leaderboard", { params: { query: { period } } });
        next = data ? { status: "ready", board: data } : { status: "error" };
      } catch {
        next = { status: "error" };
      }
      if (!cancelled) setResult({ period, state: next });
    })();
    return () => {
      cancelled = true;
    };
  }, [period, attempt]);
  const reload = useCallback(() => {
    setResult(null);
    setAttempt((count) => count + 1);
  }, []);
  // An answer of the other tab is not shown under this one.
  const state: BoardState = result && result.period === period ? result.state : { status: "loading" };
  return { state, reload };
}

/** French uses the singular for 0 and 1: "0 point", "1 point", "2 points". */
function pointsLabel(count: number): string {
  return `${count} ${count > 1 ? "points" : "point"}`;
}

function rankLabel(rank: number): string {
  return rank === 1 ? "1er" : `${rank}e`;
}

/** Top 10 of the people with points: two tabs, own row marked by a badge and a pale fill, own place under the list when outside it. */
export function Leaderboard({ onMission }: { onMission: () => void }) {
  const [period, setPeriod] = useState<Period>("week");
  const { state, reload } = useLeaderboard(period);

  return (
    <section aria-label="Classement" className="flex flex-col gap-sm">
      <h2 className="text-label font-bold">Classement</h2>
      <div role="group" aria-label="Période du classement" className="flex gap-sm">
        {periods.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={period === item.value}
            onClick={() => setPeriod(item.value)}
            className={`flex min-h-touch min-w-0 flex-1 items-center justify-center rounded-control border-2 px-sm text-center text-hint font-semibold text-text ${
              period === item.value ? "border-primary bg-primary-soft" : "border-border-strong bg-background"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {state.status === "loading" ? (
        <p role="status" className="py-md text-center text-hint text-muted">
          Chargement du classement…
        </p>
      ) : state.status === "error" ? (
        <div className="flex flex-col gap-md">
          <p role="alert" className="text-center text-hint font-semibold text-error-text">
            Pas de connexion. Le classement n&apos;a pas pu s&apos;afficher. Réessayez quand le réseau revient.
          </p>
          <BigButton tone="primary" shape="wide" icon={<RetryIcon />} label="Réessayer" onClick={reload} />
        </div>
      ) : state.board.entries.length === 0 ? (
        <div className="flex flex-col items-center gap-md rounded-card border border-border bg-background p-md text-center">
          <span className="text-accent-text">
            <StarIcon />
          </span>
          <p className="text-label font-bold">Soyez le premier : faites une mission</p>
          <BigButton tone="primary" shape="wide" icon={<MicIcon />} label="Faire une mission" onClick={onMission} />
        </div>
      ) : (
        <>
          <ol className="divide-y divide-border overflow-hidden rounded-card border border-border bg-background">
            {state.board.entries.map((entry, index) => (
              <li
                // Ties share a rank and short names can repeat: the position in the list is unique.
                key={index}
                aria-current={entry.isMe ? "true" : undefined}
                className={`flex min-h-touch items-center gap-sm px-sm py-xs web:px-md ${entry.isMe ? "bg-primary-soft" : ""}`}
              >
                <span
                  className={`flex size-icon-lg shrink-0 items-center justify-center rounded-full text-caption font-bold ${
                    entry.rank === 1 ? "bg-accent text-on-accent" : "bg-surface text-text"
                  }`}
                >
                  {rankLabel(entry.rank)}
                </span>
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-sm text-hint font-semibold">
                  <span className="min-w-0 break-words">{entry.name}</span>
                  {entry.isMe && (
                    <span className="rounded-pill bg-primary px-sm text-caption font-bold text-on-primary">Vous</span>
                  )}
                </span>
                <span className="shrink-0 whitespace-nowrap text-hint font-bold">{pointsLabel(entry.points)}</span>
              </li>
            ))}
          </ol>
          {state.board.me && !state.board.entries.some((entry) => entry.isMe) && (
            <p
              role="status"
              className="flex min-h-touch items-center justify-center rounded-control border-2 border-primary bg-primary-soft px-md text-hint font-bold"
            >
              Vous : {rankLabel(state.board.me.rank)}, {pointsLabel(state.board.me.points)}
            </p>
          )}
        </>
      )}
    </section>
  );
}
