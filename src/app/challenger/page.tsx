"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { CheckIcon, PhoneIcon, RetryIcon } from "@/components/ui/icons";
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
import { PointsView } from "@/features/challenger/points-view";
import { useStoredLanguage } from "@/features/contributor/contributor";
import { speak, speakText, stopSpeaking } from "@/lib/voice/speak";

type Step = "entry" | "code" | "points";
type Channel = "phone" | "email";

const phoneLength = 9;
const codeLength = 6;

/** Groups a Guinean number for reading: 620 00 00 00. */
function formatPhone(digits: string): string {
  return [digits.slice(0, 3), digits.slice(3, 5), digits.slice(5, 7), digits.slice(7, 9)]
    .filter(Boolean)
    .join(" ");
}

/** Points waiting on a phone without an account, with the invitation to keep them. */
function PendingNote() {
  const { points } = usePoints();
  if (!points || points.pendingPoints === 0) return null;
  return (
    <p className="text-center text-hint">
      Vous avez déjà {points.pendingPoints} {points.pendingPoints > 1 ? "points" : "point"} en
      attente. Créez votre compte pour les garder.
    </p>
  );
}

/** Challenger screen (CHA-01 to CHA-07): number or email, code, then points and streak. */
export default function ChallengerPage() {
  const router = useRouter();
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
    if (step === "entry") void speak(channel === "phone" ? "challenger-phone" : "challenger-email", language);
    if (step === "code") void speak("challenger-code", language);
    return stopSpeaking;
  }, [step, channel, mode, language]);

  if (!language || mode === "loading") return null;
  const spokenIn = language;

  function leave() {
    spoken.current = null;
    stopSpeaking();
    if (window.history.length > 1) router.back();
    else router.push("/mission");
  }

  async function sayProblem(found: Problem) {
    await speak(found.phrase, spokenIn);
    // Stopped by a new tap or by leaving: do not go on talking.
    if (spoken.current !== found) return;
    if (found.remainingAttempts !== undefined) await speakText(attemptsSentence(found.remainingAttempts));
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
    stopSpeaking();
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
    stopSpeaking();
    const outcome = await confirmCode(target, code);
    setBusy(false);
    if (!outcome.ok) {
      setCode("");
      showProblem(outcome.problem);
      return;
    }
    setJustJoined({ joinedExistingAccount: outcome.joinedExistingAccount });
    setMode("challenger");
    setStep("points");
  }

  const backLink = (
    <button
      type="button"
      onClick={leave}
      className="flex min-h-touch items-center self-start rounded-control px-md text-hint font-bold text-muted"
    >
      Retour
    </button>
  );

  if (step === "points") {
    return (
      <main className="mx-auto flex w-full max-w-content flex-1 flex-col gap-md p-md">
        <header>{backLink}</header>
        <PointsView language={language} justJoined={justJoined} />
      </main>
    );
  }

  const problemText = problem
    ? `${voicePhrases[problem.phrase]}${
        problem.remainingAttempts !== undefined ? ` ${attemptsSentence(problem.remainingAttempts)}` : ""
      }`
    : null;
  const problemNode = problemText && (
    <p role="alert" className="text-center text-hint font-bold text-danger">
      {problemText}
    </p>
  );
  const textButtonClasses =
    "flex min-h-touch items-center justify-center rounded-control px-md text-hint font-bold";

  if (step === "code") {
    const needsNewCode = problem?.action === "new-code";
    const stopped = problem?.action === "stop";
    return (
      <main className="mx-auto flex w-full max-w-content flex-1 flex-col gap-md p-md">
        <header>{backLink}</header>
        <p className="text-center text-hint">
          Le code est parti vers <span className="font-bold">{sent?.targetMasked}</span>.
        </p>
        {sent?.devCode && (
          <p className="text-center text-hint text-muted">Code de démonstration : {sent.devCode}</p>
        )}
        <output aria-label="Code tapé" className="grid grid-cols-6 gap-xs">
          {Array.from({ length: codeLength }, (_, index) => (
            <span
              key={index}
              className="flex h-action items-center justify-center rounded-control border border-border bg-surface text-title font-bold"
            >
              {code[index] ?? ""}
            </span>
          ))}
        </output>
        {problemNode}
        {!needsNewCode && !stopped && (
          <DigitKeypad
            onDigit={(digit) => typeDigit(digit, codeLength, (update) => setCode(update))}
            onErase={() => setCode((digits) => digits.slice(0, -1))}
          />
        )}
        {needsNewCode || stopped ? (
          !stopped && (
            <BigButton
              tone="primary"
              shape="wide"
              icon={<RetryIcon />}
              label="Nouveau code"
              disabled={busy || !target}
              onClick={() => target && void askCode(target)}
            />
          )
        ) : (
          <BigButton
            tone="primary"
            shape="wide"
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
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-content flex-1 flex-col gap-md p-md">
      <header>{backLink}</header>
      <PendingNote />
      {channel === "phone" ? (
        <>
          <p className="text-center text-hint">Votre numéro de téléphone</p>
          <output
            aria-label="Numéro tapé"
            className="flex min-h-action items-center justify-center rounded-control border border-border bg-surface text-title font-bold"
          >
            {formatPhone(phone)}
          </output>
        </>
      ) : (
        <label className="flex flex-col gap-xs">
          <span className="text-hint font-bold">Votre email</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setProblem(null);
              setEmail(event.target.value);
            }}
            className="min-h-action rounded-control border border-border bg-surface px-md text-label text-text"
          />
        </label>
      )}
      {problemNode}
      {channel === "phone" && (
        <DigitKeypad
          onDigit={(digit) => typeDigit(digit, phoneLength, (update) => setPhone(update))}
          onErase={() => setPhone((digits) => digits.slice(0, -1))}
        />
      )}
      {problem?.action !== "stop" && (
        <BigButton
          tone="primary"
          shape="wide"
          icon={<PhoneIcon />}
          label="Recevoir mon code"
          disabled={busy || !entryReady}
          onClick={askFromEntry}
        />
      )}
      <button
        type="button"
        onClick={() => chooseChannel(channel === "phone" ? "email" : "phone")}
        className={`${textButtonClasses} text-muted`}
      >
        {channel === "phone" ? "Utiliser mon email" : "Utiliser mon numéro"}
      </button>
    </main>
  );
}
