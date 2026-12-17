/**
 * Rewards of the signed-in person: the offers points can be exchanged for
 * (GET /rewards) and the exchange request (POST /redemptions). The request
 * carries an id created on the phone, so sending it again never debits twice.
 * The person's own requests come from GET /me/redemptions.
 */
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type Offer = Schemas["RewardOfferOut"];
export type Receipt = Schemas["RedemptionReceipt"];

export type OffersState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; offers: Offer[] };

/** Offers of the API, with a way to ask again (after a cut, or after an exchange used some stock). */
export function useOffers(): { state: OffersState; reload: () => void } {
  const [state, setState] = useState<OffersState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let next: OffersState;
      try {
        const { data } = await api.GET("/api/v1/rewards");
        next = data ? { status: "ready", offers: data } : { status: "error" };
      } catch {
        next = { status: "error" };
      }
      if (!cancelled) setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);
  const reload = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((count) => count + 1);
  }, []);
  return { state, reload };
}

/** What went wrong with an exchange, in terms of what the person can do next. */
export type ExchangeProblem =
  /** Not enough points; `missing` is how many are lacking when the API said. */
  | { kind: "not-enough"; missing: number | null }
  | { kind: "unavailable" }
  | { kind: "account-required" }
  /** Nothing reached the API, or a temporary failure: the same request can be sent again. */
  /** `freshId`: the API refused this request id (409 conflict): the next try must use a new one. */
  | { kind: "retry"; offline: boolean; freshId?: boolean };

export type ExchangeOutcome = { ok: true; receipt: Receipt } | { ok: false; problem: ExchangeProblem };

function errorOf(error: unknown): { code?: string; details?: Record<string, unknown> } {
  const detail = (error as { error?: { code?: string; details?: Record<string, unknown> } } | undefined)?.error;
  return detail && typeof detail === "object" ? detail : {};
}

/** Asks to exchange points for an offer. `requestId` stays the same when the same request is sent again. */
export async function requestExchange(requestId: string, offerId: string): Promise<ExchangeOutcome> {
  let result;
  try {
    result = await api.POST("/api/v1/redemptions", { body: { id: requestId, offerId } });
  } catch {
    return { ok: false, problem: { kind: "retry", offline: true } };
  }
  if (result.data) return { ok: true, receipt: result.data };
  const status = result.response.status;
  const { code, details } = errorOf(result.error);
  if (status === 403 && code === "compte_requis") return { ok: false, problem: { kind: "account-required" } };
  if (status === 409 && code === "points_insuffisants") {
    const confirmed = details?.confirmedPoints;
    const cost = details?.costPoints;
    const missing = typeof confirmed === "number" && typeof cost === "number" ? Math.max(cost - confirmed, 0) : null;
    return { ok: false, problem: { kind: "not-enough", missing } };
  }
  if (status === 404 || (status === 409 && code === "offre_indisponible")) {
    return { ok: false, problem: { kind: "unavailable" } };
  }
  // Another 409 (request id already taken): nothing was debited, a new id lets the next try go through.
  if (status === 409) return { ok: false, problem: { kind: "retry", offline: false, freshId: true } };
  return { ok: false, problem: { kind: "retry", offline: false } };
}

/** "5 000" : thousands separated by a space, for costs and balances. */
export function formatCount(count: number): string {
  return count.toLocaleString("fr-FR");
}

export function pointsText(count: number): string {
  return `${formatCount(count)} ${count > 1 ? "points" : "point"}`;
}

const operatorNames: Record<NonNullable<Offer["operator"]>, string> = {
  orange: "Orange",
  mtn: "MTN",
  cellcom: "Cellcom",
};

/** Name of the operator that serves the offer, or null when it has none. */
export function operatorName(offer: Offer): string | null {
  return offer.operator ? operatorNames[offer.operator] : null;
}

export type Redemption = Schemas["RedemptionOut"];

export type RedemptionsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; items: Redemption[] };

/** The person's own exchange requests (whole account, newest first), with a way to ask again. */
export function useRedemptions(): { state: RedemptionsState; reload: () => void } {
  const [state, setState] = useState<RedemptionsState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let next: RedemptionsState;
      try {
        const { data } = await api.GET("/api/v1/me/redemptions");
        next = data ? { status: "ready", items: data } : { status: "error" };
      } catch {
        next = { status: "error" };
      }
      if (!cancelled) setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);
  const reload = useCallback(() => {
    // Keep the current list on screen while refreshing; only the first load shows a spinner.
    setState((current) => (current.status === "ready" ? current : { status: "loading" }));
    setAttempt((count) => count + 1);
  }, []);
  return { state, reload };
}

/** "16 déc." : day and short month in French. */
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}
