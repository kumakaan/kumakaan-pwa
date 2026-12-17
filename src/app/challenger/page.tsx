"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { PageShell } from "@/components/ui/page-shell";
import { CheckIcon, MailIcon, PhoneIcon, RetryIcon } from "@/components/ui/icons";
import { AppHeader, BackButton } from "@/features/challenger/app-header";
import { voicePhrases } from "@/config/voice";
import {
  attemptsSentence,
  confirmCode,
  readStoredMode,
  requestCode,
  usePoints,
  type CodeSent,
  type Problem,
  type Target,
} from "@/features/challenger/challenger";
import { CodeField } from "@/features/challenger/code-field";
import { keepCursorAtEnd } from "@/features/challenger/keep-cursor-at-end";
import { readProfile, emptyDraft, type ProfileDraft } from "@/features/challenger/profile";
import { ProfileStep } from "@/features/challenger/profile-step";
import { PointsView } from "@/features/challenger/points-view";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

type Step = "entry" | "code" | "profile" | "points";
type Channel = "phone" | "email";

const phoneLength = 9;
const codeLength = 6;

/** Groups a Guinean number for reading: 620 00 00 00. */
function formatPhone(digits: string): string {
  return [digits.slice(0, 3), digits.slice(3, 5), digits.slice(5, 7), digits.slice(7, 9)]
    .filter(Boolean)
    .join(" ");
}

/** Digits of a typed or pasted number; with the country code (224 or 00224) it keeps its nine digits. */
function phoneDigitsOf(value: string): string {
  const digits = value.replace(/\D/g, "");
  return (digits.length > phoneLength ? digits.replace(/^(00)?224/, "") : digits).slice(0, phoneLength);
}

/** Points waiting on a phone without an account, with the invitation to keep them. */
function PendingNote() {
  const { points } = usePoints();
  if (!points || points.pendingPoints === 0) return null;
  return (
    <p className="rounded-control bg-accent-soft p-md text-hint">
      Vous avez déjà {points.pendingPoints} {points.pendingPoints > 1 ? "points" : "point"} en
      attente. Créez votre compte pour les garder.
    </p>
  );
}

/** Challenger screen (CHA-01 to CHA-07): number or email, code, then points and streak. */
export default function ChallengerPage() {
  const router = useRouter();
  const voice = useScreenVoice();
  const language = useStoredLanguage();
  const [mode, setMode] = useState<"loading" | "simple" | "challenger">("loading");
  const [step, setStep] = useState<Step>("entry");
  const [channel, setChannel] = useState<Channel>("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<CodeSent | null>(null);
  // The contact the code was asked for: the same one is sent to confirm it.
  const [target, setTarget] = useState<Target | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState<"asking" | "checking" | null>(null);
  // Set at once, before the next render: two events in a row (last digit, then Enter) send one request only.
  const pending = useRef(false);
  // The last code sent: it never leaves again by itself, only with "Valider".
  const lastCode = useRef<string | null>(null);
  // The field on screen: number, email or code, one at a time.
  const field = useRef<HTMLInputElement>(null);
  const [justJoined, setJustJoined] = useState<{ joinedExistingAccount: boolean } | null>(null);
  // What the account already knows (pre-fills the profile step) and the name to greet.
  const [known, setKnown] = useState<ProfileDraft>(emptyDraft);
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    // undefined means not known yet (hydration): only a real "none" leads back to the language.
    if (language === null) router.replace("/langue");
  }, [language, router]);

  // Where to start: a phone that is already Challenger goes to its points, after the profile
  // step once if the account (an older one) is not complete. Without connection: straight to the points.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await readStoredMode();
      const profile = stored === "challenger" ? await readProfile() : null;
      if (cancelled) return;
      if (profile) {
        setKnown(profile.draft);
        setName(profile.draft.name || null);
      }
      setMode(stored);
      if (stored === "challenger") setStep(profile && !profile.complete ? "profile" : "points");
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Ready to type on arrival. Next.js keeps a page that was left: autoFocus runs once, this effect also on each return.
  const shown = Boolean(language) && mode !== "loading";
  useEffect(() => {
    if (shown) field.current?.focus();
  }, [shown, step, channel]);

  // This screen stays silent: the person chose to come here and reads the form (decision of 2026-12-16).

  if (!language || mode === "loading") return null;

  function leave() {
    voice.stop();
    if (window.history.length > 1) router.back();
    else router.push("/mission");
  }

  function showProblem(found: Problem) {
    setProblem(found);
  }

  function chooseChannel(next: Channel) {
    setProblem(null);
    setChannel(next);
  }

  const entryReady = channel === "phone" ? phone.length === phoneLength : email.includes("@");

  async function askCode(from: Target) {
    if (pending.current) return;
    pending.current = true;
    setBusy("asking");
    setProblem(null);
    voice.stop();
    const outcome = await requestCode(from);
    pending.current = false;
    setBusy(null);
    if (!outcome.ok) {
      showProblem(outcome.problem);
      return;
    }
    lastCode.current = null;
    setTarget(from);
    setSent(outcome.sent);
    setCode("");
    setStep("code");
    // Already on the screen when the code is asked again: ready for the new one.
    field.current?.focus();
  }

  function askFromEntry() {
    void askCode(channel === "phone" ? { phone } : { email: email.trim() });
  }

  /** Keeps the digits typed; the code leaves by itself once complete (typed, pasted or filled by the phone). */
  function typeCode(digits: string) {
    // Nothing new (a seventh digit): the message stays.
    if (pending.current || digits === code) return;
    setCode(digits);
    // Expired code or no try left: the message and "Nouveau code" stay, nothing leaves by itself.
    if (problem?.action === "new-code") return;
    setProblem(null);
    if (digits.length === codeLength && digits !== lastCode.current) void validate(digits);
  }

  async function validate(digits: string) {
    if (pending.current || !target || digits.length !== codeLength) return;
    pending.current = true;
    lastCode.current = digits;
    setBusy("checking");
    setProblem(null);
    voice.stop();
    const outcome = await confirmCode(target, digits);
    pending.current = false;
    setBusy(null);
    if (!outcome.ok) {
      const { phrase } = outcome.problem;
      // Not judged (no network, server down): the code stays, "Valider" sends it again.
      if (phrase !== "judge-offline" && phrase !== "challenger-failed") setCode("");
      showProblem(outcome.problem);
      field.current?.focus();
      return;
    }
    setJustJoined({ joinedExistingAccount: outcome.joinedExistingAccount });
    setMode("challenger");
    setKnown(outcome.known);
    setName(outcome.known.name || null);
    setStep(outcome.profileComplete ? "points" : "profile");
  }

  const back = { onClick: leave };

  if (step === "points") {
    return (
      <PageShell width="wide">
        <AppHeader title="Mes points" hidePoints />
        <main className="flex flex-1 flex-col">
          <PointsView language={language} justJoined={justJoined} name={name} />
        </main>
      </PageShell>
    );
  }

  const problemText = problem
    ? `${voicePhrases[problem.phrase]}${
        problem.remainingAttempts !== undefined ? ` ${attemptsSentence(problem.remainingAttempts)}` : ""
      }`
    : null;
  const problemNode = problemText && (
    <p role="alert" className="text-hint font-bold text-error-text">
      {problemText}
    </p>
  );
  const textButtonClasses =
    "flex min-h-touch items-center justify-center rounded-pill px-md text-hint font-semibold";
  const cardClasses = "flex flex-col gap-md bg-background web:rounded-card web:border web:border-border web:p-md";
  /** Title of a card; on the web the back button sits in front of it instead of floating above the card. */
  const cardTitle = (title: string) => (
    <div className="flex items-center gap-sm">
      <span className="hidden web:block">
        <BackButton back={back} />
      </span>
      <h1 className="text-title font-bold">{title}</h1>
    </div>
  );
  // Phones: the form starts at the top, so the keyboard of the phone leaves the field and the button in sight.
  const formClasses = "flex flex-1 flex-col web:justify-center";

  if (step === "profile") {
    return (
      <PageShell width="form">
        <AppHeader hidePoints />
        <main className="flex flex-1 flex-col justify-center">
          <ProfileStep
            initial={known}
            onDone={(saved) => {
              setName(saved);
              setStep("points");
            }}
          />
        </main>
      </PageShell>
    );
  }

  if (step === "code") {
    const needsNewCode = problem?.action === "new-code";
    const stopped = problem?.action === "stop";
    return (
      <PageShell width="form">
        <AppHeader back={back} hidePoints hideOnWeb />
        <main className={formClasses}>
          <div className={cardClasses}>
            {cardTitle("Votre code")}
            <p className="text-hint">
              Le code est parti vers <span className="font-bold">{sent?.targetMasked}</span>.
            </p>
            {sent?.devCode && (
              <p className="text-hint text-muted">Code de démonstration : {sent.devCode}</p>
            )}
            {!stopped && (
              <CodeField
                ref={field}
                code={code}
                length={codeLength}
                onChange={typeCode}
                onEnter={() => void validate(code)}
              />
            )}
            {/* Always there, so screen readers announce the change; under the boxes, above the keyboard of the phone. */}
            <p role="status" className={busy === "checking" ? "text-hint text-muted" : "sr-only"}>
              {busy === "checking" ? "Vérification…" : ""}
            </p>
            {problemNode}
            {needsNewCode || stopped ? (
              !stopped && (
                <BigButton
                  tone="primary"
                  shape="main"
                  icon={<RetryIcon />}
                  label="Nouveau code"
                  disabled={busy !== null || !target}
                  onClick={() => target && void askCode(target)}
                />
              )
            ) : (
              <BigButton
                tone="primary"
                shape="main"
                icon={<CheckIcon />}
                label="Valider"
                disabled={busy !== null || code.length !== codeLength}
                onClick={() => void validate(code)}
              />
            )}
            {!needsNewCode && !stopped && (
              <button
                type="button"
                disabled={busy !== null || !target}
                onClick={() => target && void askCode(target)}
                className={`${textButtonClasses} text-primary`}
              >
                Renvoyer le code
              </button>
            )}
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => {
                setProblem(null);
                setStep("entry");
              }}
              className={`${textButtonClasses} text-muted`}
            >
              {channel === "phone" ? "Changer de numéro" : "Changer d'email"}
            </button>
          </div>
        </main>
      </PageShell>
    );
  }

  const tabClasses = (active: boolean) =>
    `flex min-h-touch min-w-0 flex-1 flex-col items-center justify-center gap-xs rounded-control border-2 px-sm text-center text-hint font-semibold text-text web:flex-row web:gap-sm ${
      active ? "border-primary bg-primary-soft" : "border-border-strong bg-background"
    }`;

  return (
    <PageShell width="form">
      <AppHeader back={back} hidePoints hideOnWeb />
      <main className={formClasses}>
        <div className={cardClasses}>
          {cardTitle("Se connecter")}
          <div role="group" aria-label="Comment recevoir le code" className="flex gap-sm">
            <button
              type="button"
              aria-pressed={channel === "phone"}
              onClick={() => chooseChannel("phone")}
              className={tabClasses(channel === "phone")}
            >
              <PhoneIcon />
              Téléphone
            </button>
            <button
              type="button"
              aria-pressed={channel === "email"}
              onClick={() => chooseChannel("email")}
              className={tabClasses(channel === "email")}
            >
              <MailIcon />
              Email
            </button>
          </div>
          <PendingNote />
          {channel === "phone" ? (
            <>
              <p className="text-hint">Votre numéro de téléphone</p>
              <input
                ref={field}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                aria-label="Numéro de téléphone"
                autoFocus
                value={formatPhone(phone)}
                onChange={(event) => {
                  setProblem(null);
                  const digits = phoneDigitsOf(event.target.value);
                  // Erasing a space only removes the digit before it, so the field never gets stuck.
                  const erasedSpace = digits === phone && event.target.value.length < formatPhone(phone).length;
                  setPhone(erasedSpace ? phone.slice(0, -1) : digits);
                }}
                onSelect={keepCursorAtEnd}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && entryReady) askFromEntry();
                }}
                className="min-h-key w-full rounded-control border-2 border-border-strong bg-background px-md text-center text-title font-bold"
              />
            </>
          ) : (
            <label className="flex flex-col gap-xs">
              <span className="text-hint font-bold">Votre email</span>
              <input
                ref={field}
                type="email"
                inputMode="email"
                autoComplete="email"
                autoFocus
                value={email}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && entryReady) askFromEntry();
                }}
                onChange={(event) => {
                  setProblem(null);
                  setEmail(event.target.value);
                }}
                className="min-h-key rounded-control border-2 border-border-strong bg-background px-md text-label text-text"
              />
            </label>
          )}
          {problemNode}
          {problem?.action !== "stop" && (
            <BigButton
              tone="primary"
              shape="main"
              icon={channel === "phone" ? <PhoneIcon /> : <MailIcon />}
              label="Recevoir mon code"
              disabled={busy !== null || !entryReady}
              onClick={askFromEntry}
            />
          )}
        </div>
      </main>
    </PageShell>
  );
}
