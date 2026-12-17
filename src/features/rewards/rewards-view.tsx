"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { BigButton } from "@/components/ui/big-button";
import {
  BackIcon,
  CheckIcon,
  ClockIcon,
  CrossIcon,
  GiftIcon,
  LargeIcon,
  PhoneIcon,
  RetryIcon,
  SignalIcon,
  StarIcon,
  UserIcon,
} from "@/components/ui/icons";
import { usePoints } from "@/features/challenger/challenger";
import {
  formatCount,
  operatorName,
  pointsText,
  requestExchange,
  shortDate,
  useOffers,
  useRedemptions,
  type ExchangeProblem,
  type Offer,
  type Redemption,
} from "@/features/rewards/rewards";

const kindIcons: Record<Offer["kind"], ReactNode> = {
  credit: <PhoneIcon />,
  data: <SignalIcon />,
  autre: <GiftIcon />,
};

const kindNames: Record<Offer["kind"], string> = {
  credit: "Crédit téléphone",
  data: "Internet",
  autre: "Cadeau",
};

/** Round icon of the kind of reward, in the gold of the points. */
function KindBadge({ kind }: { kind: Offer["kind"] }) {
  return (
    <span className="flex size-key shrink-0 items-center justify-center rounded-full bg-accent text-on-accent">
      {kindIcons[kind]}
    </span>
  );
}

/** Progress toward a cost the person cannot pay yet; a bar for the eye, the words for the rest. */
function Progress({ have, cost }: { have: number; cost: number }) {
  const percent = Math.min(100, Math.round((have / cost) * 100));
  return (
    <div className="flex flex-col gap-xs">
      <div className="h-sm w-full overflow-hidden rounded-pill bg-border-strong" aria-hidden="true">
        <div className="h-full rounded-pill bg-accent" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-hint font-semibold text-accent-text">Encore {pointsText(cost - have)}</p>
    </div>
  );
}

function OfferCard({ offer, balance, onExchange }: { offer: Offer; balance: number; onExchange: () => void }) {
  const affordable = balance >= offer.costPoints;
  const canExchange = offer.inStock && affordable;
  const operator = operatorName(offer);
  return (
    <li className="flex flex-col gap-md rounded-card border border-border bg-background p-md">
      <div className="flex items-center gap-md">
        <KindBadge kind={offer.kind} />
        <div className="min-w-0 flex-1">
          <p className="break-words text-title font-bold">{offer.displayValue}</p>
          <p className="break-words text-hint text-muted">
            {kindNames[offer.kind]}
            {operator && `, ${operator}`}
          </p>
        </div>
      </div>
      <p className="flex items-center gap-xs text-label font-bold">
        <span className="text-accent-text">
          <StarIcon />
        </span>
        {pointsText(offer.costPoints)}
      </p>
      {!offer.inStock ? (
        <p role="status" className="text-hint font-semibold text-muted">
          Épuisé pour le moment. Revenez plus tard.
        </p>
      ) : (
        !affordable && <Progress have={balance} cost={offer.costPoints} />
      )}
      <BigButton
        tone="primary"
        shape="wide"
        icon={<GiftIcon />}
        label="Échanger"
        disabled={!canExchange}
        onClick={onExchange}
      />
    </li>
  );
}

const statusLooks: Record<Redemption["status"], { label: string; icon: ReactNode; className: string; iconClassName: string }> = {
  en_attente: { label: "En cours", icon: <ClockIcon />, className: "bg-accent-soft text-text", iconClassName: "text-accent-text" },
  servie: { label: "Reçue", icon: <CheckIcon />, className: "bg-primary-soft text-text", iconClassName: "text-primary" },
  refusee: {
    label: "Refusée, points rendus",
    icon: <CrossIcon />,
    className: "bg-surface text-error-text",
    iconClassName: "",
  },
};

/** Status of a request: an icon and words, never the color alone. */
function StatusBadge({ status }: { status: Redemption["status"] }) {
  const look = statusLooks[status];
  return (
    <span
      className={`flex w-fit items-center gap-xs rounded-pill px-sm py-xs text-hint font-semibold ${look.className}`}
    >
      <span className={look.iconClassName}>{look.icon}</span>
      {look.label}
    </span>
  );
}

function RedemptionCard({ item }: { item: Redemption }) {
  return (
    <li className="flex flex-col gap-sm rounded-card border border-border bg-background p-md">
      <div className="flex items-start justify-between gap-md">
        <div className="min-w-0 flex-1">
          <p className="break-words text-title font-bold">{item.displayValue}</p>
          <p className="break-words text-hint text-muted">{item.offerTitle}</p>
        </div>
        <p className="shrink-0 text-hint text-muted">{shortDate(item.createdAt)}</p>
      </div>
      <p className="flex items-center gap-xs text-label font-bold">
        <span className="text-accent-text">
          <StarIcon />
        </span>
        {pointsText(item.points)}
      </p>
      <StatusBadge status={item.status} />
    </li>
  );
}

/** "Mes demandes": what the person asked for before and where each request stands. Never blocks the offers. */
function Redemptions({ state, onRetry }: { state: ReturnType<typeof useRedemptions>["state"]; onRetry: () => void }) {
  if (state.status === "loading") return null;
  if (state.status === "error") {
    return (
      <section aria-label="Mes demandes" className="flex flex-col gap-sm">
        <p role="alert" className="text-center text-hint font-semibold text-error-text">
          Vos demandes n&apos;ont pas pu s&apos;afficher.
        </p>
        <BigButton tone="light" shape="wide" icon={<RetryIcon />} label="Réessayer" onClick={onRetry} />
      </section>
    );
  }
  return (
    <section aria-labelledby="my-requests-title" className="flex flex-col gap-md">
      <h2 id="my-requests-title" className="text-label font-bold">
        Mes demandes
      </h2>
      {state.items.length === 0 ? (
        <p className="text-hint text-muted">Vous n&apos;avez encore rien échangé.</p>
      ) : (
        <ul className="flex flex-col gap-md web:grid web:grid-cols-2 web:items-start">
          {state.items.map((item) => (
            <RedemptionCard key={item.id} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Words for each way an exchange can fail: what happened, then what to do. */
function problemText(problem: ExchangeProblem): string {
  switch (problem.kind) {
    case "not-enough":
      return problem.missing
        ? `Vous n'avez pas assez de points. Il vous en manque ${pointsText(problem.missing)}. Continuez à enregistrer des voix.`
        : "Vous n'avez pas assez de points pour cette récompense. Continuez à enregistrer des voix.";
    case "unavailable":
      return "Cette récompense n'est plus disponible. Choisissez-en une autre.";
    case "account-required":
      return "Connectez-vous à votre compte pour échanger vos points.";
    case "retry":
      return problem.offline
        ? "Pas de connexion. Vos points n'ont pas bougé. Réessayez quand le réseau revient."
        : "Ça n'a pas marché. Vos points n'ont pas bougé. Réessayez dans un instant.";
  }
}

type Step =
  | { name: "list" }
  | { name: "confirm"; offer: Offer; requestId: string; problem: ExchangeProblem | null }
  | { name: "done"; offer: Offer };

/** Rewards of a signed-in person: the offers, then one confirmation, then a message that the team takes over. */
export function RewardsView() {
  const router = useRouter();
  const { points, reload: reloadPoints } = usePoints();
  const { state, reload: reloadOffers } = useOffers();
  const { state: requests, reload: reloadRequests } = useRedemptions();
  const [step, setStep] = useState<Step>({ name: "list" });
  const [sending, setSending] = useState(false);
  // Set at once on tap: a second tap in the same frame cannot send a second request.
  const sendingRef = useRef(false);

  const balance = points?.confirmedPoints ?? 0;

  function back() {
    setStep({ name: "list" });
  }

  async function confirm(current: Extract<Step, { name: "confirm" }>) {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    const outcome = await requestExchange(current.requestId, current.offer.id);
    sendingRef.current = false;
    setSending(false);
    if (outcome.ok) {
      reloadPoints();
      reloadOffers();
      reloadRequests();
      setStep({ name: "done", offer: current.offer });
      return;
    }
    // The balance or the stock changed behind our back: show the truth again.
    if (outcome.problem.kind === "not-enough") reloadPoints();
    if (outcome.problem.kind === "unavailable") reloadOffers();
    const problem = outcome.problem;
    const requestId = problem.kind === "retry" && problem.freshId ? crypto.randomUUID() : current.requestId;
    setStep({ ...current, requestId, problem });
  }

  if (step.name === "done") {
    return (
      <div className="flex flex-1 flex-col gap-lg">
        <div className="flex flex-1 flex-col items-center justify-center gap-md text-center">
          <span className="flex size-key items-center justify-center rounded-full bg-success text-on-success motion-safe:animate-pop">
            <LargeIcon>
              <CheckIcon />
            </LargeIcon>
          </span>
          <h2 className="text-title font-bold">Demande envoyée</h2>
          <p role="status" className="text-label font-semibold">
            {step.offer.displayValue}
          </p>
          <p className="text-hint">
            L&apos;équipe s&apos;en occupe. Vos {pointsText(step.offer.costPoints)} sont déjà retirés.
          </p>
        </div>
        <div className="flex flex-col gap-md">
          <BigButton tone="primary" shape="main" icon={<StarIcon />} label="Mes points" onClick={() => router.push("/challenger")} />
          <BigButton tone="light" shape="wide" icon={<GiftIcon />} label="Autres récompenses" onClick={back} />
        </div>
      </div>
    );
  }

  if (step.name === "confirm") {
    const { offer, problem } = step;
    const after = balance - offer.costPoints;
    // These two cannot be fixed by sending again: only a way back.
    const final = problem?.kind === "not-enough" || problem?.kind === "unavailable" || problem?.kind === "account-required";
    return (
      <div className="flex flex-1 flex-col gap-lg">
        <div className="flex flex-1 flex-col items-center justify-center gap-md text-center">
          <KindBadge kind={offer.kind} />
          <h2 className="break-words text-display font-bold">{offer.displayValue}</h2>
          <p className="text-hint text-muted">
            {kindNames[offer.kind]}
            {operatorName(offer) && `, ${operatorName(offer)}`}
          </p>
          <p className="flex items-center gap-xs text-label font-bold">
            <span className="text-accent-text">
              <StarIcon />
            </span>
            {pointsText(offer.costPoints)}
          </p>
          {problem ? (
            <p role="alert" className="text-hint font-semibold text-error-text">
              {problemText(problem)}
            </p>
          ) : (
            <p className="text-hint">
              {after >= 0 ? `Il vous restera ${pointsText(after)}.` : "Vous n'avez pas assez de points."}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-md">
          {problem?.kind === "account-required" ? (
            <BigButton tone="primary" shape="main" icon={<UserIcon />} label="Me connecter" onClick={() => router.push("/challenger")} />
          ) : final ? null : (
            <BigButton
              tone="success"
              shape="main"
              icon={problem ? <RetryIcon /> : <CheckIcon />}
              label={sending ? "Envoi…" : problem ? "Réessayer" : "Oui, échanger"}
              disabled={sending}
              onClick={() => void confirm(step)}
            />
          )}
          <BigButton
            tone="light"
            shape="wide"
            icon={final ? <BackIcon /> : <CrossIcon />}
            label={final ? "Retour" : "Non, retour"}
            disabled={sending}
            onClick={back}
          />
        </div>
      </div>
    );
  }

  const hasPending = requests.status === "ready" && requests.items.some((item) => item.status === "en_attente");
  const requestsSection = <Redemptions state={requests} onRetry={reloadRequests} />;

  return (
    <div className="flex flex-1 flex-col gap-md">
      <section
        aria-label="Mes points"
        className="flex items-center gap-md rounded-card border border-border bg-background p-md"
      >
        <span className="flex size-key shrink-0 items-center justify-center rounded-full bg-accent text-on-accent">
          <StarIcon />
        </span>
        <div>
          <p className="text-title font-bold">{formatCount(balance)}</p>
          <p className="text-hint text-muted">{balance > 1 ? "points confirmés" : "point confirmé"}</p>
        </div>
      </section>

      {/* A pending request goes first: it is what the person came to check. Otherwise the offers stay first. */}
      {hasPending && requestsSection}

      {state.status === "loading" ? (
        <p role="status" className="py-md text-center text-hint text-muted">
          Chargement des récompenses…
        </p>
      ) : state.status === "error" ? (
        <div className="flex flex-col gap-md">
          <p role="alert" className="text-center text-hint font-semibold text-error-text">
            Pas de connexion. Les récompenses n&apos;ont pas pu s&apos;afficher. Réessayez quand le réseau revient.
          </p>
          <BigButton tone="primary" shape="wide" icon={<RetryIcon />} label="Réessayer" onClick={reloadOffers} />
        </div>
      ) : state.offers.length === 0 ? (
        <p role="status" className="py-md text-center text-hint text-muted">
          Il n&apos;y a pas encore de récompense. Revenez bientôt : vos points vous attendent.
        </p>
      ) : (
        <ul className="flex flex-col gap-md web:grid web:grid-cols-2 web:items-start">
          {state.offers.map((offer) => (
            <OfferCard
              key={offer.id}
              offer={offer}
              balance={balance}
              onExchange={() => setStep({ name: "confirm", offer, requestId: crypto.randomUUID(), problem: null })}
            />
          ))}
        </ul>
      )}

      {!hasPending && requestsSection}
    </div>
  );
}
