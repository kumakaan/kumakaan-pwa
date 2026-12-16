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
import { DigitKeypad } from "@/features/challenger/digit-keypad";
import { useTypedInput } from "@/features/challenger/use-typed-input";
import { RegionStep } from "@/features/challenger/region-step";
import { PointsView } from "@/features/challenger/points-view";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

type Step = "entry" | "code" | "region" | "points";
type Channel = "phone" | "email";

const phoneLength = 9;
const codeLength = 6;

/** Groups a Guinean number for reading: 620 00 00 00. */
function formatPhone(digits: string): string {
  return [digits.slice(0, 3), digits.slice(3, 5), digits.slice(5, 7), digits.slice(7, 9)]
    .filter(Boolean)
    .join(" ");
}

/** Digits only, as typed or pasted. */
function digitsOf(value: string): string {
  return value.replace(/\D/g, "");
}

/** A pasted number with the country code (224) keeps its nine digits. */
function phoneDigitsOf(value: string): string {
  const digits = digitsOf(value);
  return (digits.length > phoneLength && digits.startsWith("224") ? digits.slice(3) : digits).slice(0, phoneLength);
}

/** Points waiting on a phone without an account, with the invitation to keep them. */
function PendingNote() {
  const { points } = usePoints();
  if (!points || points.pendingPoints === 0) return null;
  return (
    <p className="rounded-control bg-surface p-md text-hint">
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
  const typed = useTypedInput();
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
  const [busy, setBusy] = useState(false);
  const [justJoined, setJustJoined] = useState<{ joinedExistingAccount: boolean } | null>(null);

  useEffect(() => {
    // undefined means not known yet (hydration): only a real "none" leads back to the language.
    if (language === null) router.replace("/langue");
  }, [language, router]);

  // Where to start: a phone that is already Challenger goes straight to its points.
  useEffect(() => {
    let cancelled = false;
    void readStoredMode().then((stored) => {
      if (cancelled) return;
      setMode(stored);
      if (stored === "challenger") setStep("points");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // The problem being said out loud; cleared when the person acts or leaves, so the voice stops there.
  const spoken = useRef<Problem | null>(null);
  useEffect(() => {
    return () => {
      spoken.current = null;
    };
  }, []);

  // Say what to do at each step.
  useEffect(() => {
    if (!language || mode === "loading") return;
    if (step === "entry") void voice.auto.speak(channel === "phone" ? "challenger-phone" : "challenger-email", language);
    if (step === "code") void voice.auto.speak("challenger-code", language);
    return voice.stop;
  }, [step, channel, mode, language, voice]);

  if (!language || mode === "loading") return null;
  const spokenIn = language;

  function leave() {
    spoken.current = null;
    voice.stop();
    if (window.history.length > 1) router.back();
    else router.push("/mission");
  }

  async function sayProblem(found: Problem) {
    const result = await voice.auto.speak(found.phrase, spokenIn);
    // Stopped by a new tap or by leaving: do not go on talking.
    if (result === "cancelled" || spoken.current !== found) return;
    if (found.remainingAttempts !== undefined) await voice.auto.speakText(attemptsSentence(found.remainingAttempts));
  }

  function showProblem(found: Problem) {
    spoken.current = found;
    setProblem(found);
    void sayProblem(found);
  }

  function chooseChannel(next: Channel) {
    setProblem(null);
    setChannel(next);
  }

  function typeDigit(digit: string, length: number, set: (update: (digits: string) => string) => void) {
    // Typing a different contact clears the problem, so a refused number can be replaced.
    spoken.current = null;
    setProblem(null);
    set((digits) => (digits.length < length ? digits + digit : digits));
  }

  const entryReady = channel === "phone" ? phone.length === phoneLength : email.includes("@");

  async function askCode(from: Target) {
    if (busy) return;
    setBusy(true);
    spoken.current = null;
    setProblem(null);
    voice.stop();
    const outcome = await requestCode(from);
    setBusy(false);
    if (!outcome.ok) {
      showProblem(outcome.problem);
      return;
    }
    setTarget(from);
    setSent(outcome.sent);
    setCode("");
    setStep("code");
  }

  function askFromEntry() {
    void askCode(channel === "phone" ? { phone } : { email: email.trim() });
  }

  async function validate() {
    if (busy || !target) return;
    setBusy(true);
    spoken.current = null;
    setProblem(null);
    voice.stop();
    const outcome = await confirmCode(target, code);
    setBusy(false);
    if (!outcome.ok) {
      setCode("");
      showProblem(outcome.problem);
      return;
    }
    setJustJoined({ joinedExistingAccount: outcome.joinedExistingAccount });
    setMode("challenger");
    setStep("region");
  }

  const back = { onClick: leave };

  if (step === "points") {
    return (
      <PageShell width="wide">
        <AppHeader title="Mon espace" hidePoints />
        <main className="flex flex-1 flex-col">
          <PointsView language={language} justJoined={justJoined} />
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
  const cardClasses = "flex flex-col gap-md rounded-card border border-border bg-background p-md";
  /** Title of a card; on the web the back button sits in front of it instead of floating above the card. */
  const cardTitle = (title: string) => (
    <div className="flex items-center gap-sm">
      <span className="hidden web:block">
        <BackButton back={back} />
      </span>
      <h1 className="text-title font-bold">{title}</h1>
    </div>
  );
  const fieldClasses =
    "flex min-h-key items-center justify-center rounded-control border-2 border-border-strong bg-background text-title font-bold";

  if (step === "region") {
    return (
      <PageShell width="form">
        <AppHeader hidePoints />
        <main className="flex flex-1 flex-col justify-center">
          <RegionStep language={spokenIn} onDone={() => setStep("points")} />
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
        <main className="flex flex-1 flex-col justify-center">
          <div className={cardClasses}>
            {cardTitle("Votre code")}
            <p className="text-hint">
              Le code est parti vers <span className="font-bold">{sent?.targetMasked}</span>.
            </p>
            {sent?.devCode && (
              <p className="text-hint text-muted">Code de démonstration : {sent.devCode}</p>
            )}
            {typed && !needsNewCode && !stopped ? (
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label="Code reçu"
                maxLength={codeLength}
                autoFocus
                value={code}
                onChange={(event) => {
                  spoken.current = null;
                  setProblem(null);
                  setCode(digitsOf(event.target.value).slice(0, codeLength));
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && code.length === codeLength) void validate();
                }}
                className={`${fieldClasses} w-full tracking-widest`}
              />
            ) : (
            <output aria-label="Code tapé" className="grid grid-cols-6 gap-xs">
              {Array.from({ length: codeLength }, (_, index) => (
                <span
                  key={index}
                  className={`flex h-key items-center justify-center rounded-control border-2 text-title font-bold ${
                    index === code.length ? "border-primary" : "border-border-strong"
                  }`}
                >
                  {code[index] ?? ""}
                </span>
              ))}
            </output>
            )}
            {problemNode}
            {!typed && !needsNewCode && !stopped && (
              <DigitKeypad
                onDigit={(digit) => typeDigit(digit, codeLength, (update) => setCode(update))}
                onErase={() => setCode((digits) => digits.slice(0, -1))}
              />
            )}
            {needsNewCode || stopped ? (
              !stopped && (
                <BigButton
                  tone="primary"
                  shape="main"
                  icon={<RetryIcon />}
                  label="Nouveau code"
                  disabled={busy || !target}
                  onClick={() => target && void askCode(target)}
                />
              )
            ) : (
              <BigButton
                tone="primary"
                shape="main"
                icon={<CheckIcon />}
                label="Valider"
                disabled={busy || code.length !== codeLength}
                onClick={() => void validate()}
              />
            )}
            {!needsNewCode && !stopped && (
              <button
                type="button"
                disabled={busy || !target}
                onClick={() => target && void askCode(target)}
                className={textButtonClasses}
              >
                Renvoyer le code
              </button>
            )}
            <button
              type="button"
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
    `flex min-h-touch min-w-0 flex-1 flex-col items-center justify-center gap-xs rounded-control px-sm text-center text-hint font-semibold web:flex-row web:gap-sm ${
      active ? "bg-primary text-on-primary" : "text-text"
    }`;

  return (
    <PageShell width="form">
      <AppHeader back={back} hidePoints hideOnWeb />
      <main className="flex flex-1 flex-col justify-center">
        <div className={cardClasses}>
          {cardTitle("Se connecter")}
          <div role="group" aria-label="Comment recevoir le code" className="flex gap-xs rounded-control bg-surface p-xs">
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
              {typed ? (
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  aria-label="Numéro de téléphone"
                  autoFocus
                  value={formatPhone(phone)}
                  onChange={(event) => {
                    spoken.current = null;
                    setProblem(null);
                    const digits = phoneDigitsOf(event.target.value);
                    // Erasing a space only removes the digit before it, so the field never gets stuck.
                    const erasedSpace = digits === phone && event.target.value.length < formatPhone(phone).length;
                    setPhone(erasedSpace ? phone.slice(0, -1) : digits);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && entryReady) askFromEntry();
                  }}
                  className={`${fieldClasses} w-full`}
                />
              ) : (
                <output aria-label="Numéro tapé" className={fieldClasses}>
                  {formatPhone(phone)}
                </output>
              )}
            </>
          ) : (
            <label className="flex flex-col gap-xs">
              <span className="text-hint font-bold">Votre email</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                autoFocus={typed}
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
          {channel === "phone" && !typed && (
            <DigitKeypad
              onDigit={(digit) => typeDigit(digit, phoneLength, (update) => setPhone(update))}
              onErase={() => setPhone((digits) => digits.slice(0, -1))}
            />
          )}
          {problem?.action !== "stop" && (
            <BigButton
              tone="primary"
              shape="main"
              icon={<PhoneIcon />}
              label="Recevoir mon code"
              disabled={busy || !entryReady}
              onClick={askFromEntry}
            />
          )}
        </div>
      </main>
    </PageShell>
  );
}
