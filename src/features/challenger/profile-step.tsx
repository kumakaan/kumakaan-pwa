"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { BigButton } from "@/components/ui/big-button";
import {
  BackIcon,
  CalendarIcon,
  CheckIcon,
  MapPinIcon,
  MarsIcon,
  RetryIcon,
  UserIcon,
  VenusIcon,
} from "@/components/ui/icons";
import {
  emptyDraft,
  loadProfileOptions,
  saveProfile,
  type ProfileChoice,
  type ProfileDraft,
  type ProfileOptions,
} from "@/features/challenger/profile";

type ProfileStepProps = {
  /** What the account already knows: the steps already answered are skipped. */
  initial: ProfileDraft;
  /** Called with the saved name when the profile is complete. */
  onDone: (name: string) => void;
  /** Editing an existing profile: starts at the first step and offers to cancel. */
  editing?: { onCancel: () => void };
};

type Field = keyof ProfileDraft;

const fields: Field[] = ["name", "ageRange", "gender", "region"];
const nameMaxLength = 80;

const titles: Record<Field, string> = {
  name: "Votre nom",
  ageRange: "Votre âge",
  gender: "Vous êtes",
  region: "D'où venez-vous ?",
};

const hints: Record<Exclude<Field, "name">, string> = {
  ageRange: "Touchez votre tranche d'âge.",
  gender: "Touchez votre choix.",
  region: "Touchez le nom de votre région.",
};

/** One icon per choice, drawn here: the API only gives a key the app has no drawing for. */
function iconOf(field: Field, code: string): ReactNode {
  if (field === "ageRange") return <CalendarIcon />;
  if (field === "region") return <MapPinIcon />;
  if (code === "femme") return <VenusIcon />;
  if (code === "homme") return <MarsIcon />;
  return <UserIcon />;
}

/** First step still to answer, so a known value is never asked again. */
function firstOpenStep(draft: ProfileDraft): number {
  const index = fields.findIndex((field) => draft[field].trim() === "");
  return index === -1 ? fields.length - 1 : index;
}

function messageOf(failure: "offline" | "invalid" | "failed"): string {
  if (failure === "offline") return "Pas de connexion. Vérifiez votre réseau, puis touchez Valider pour réessayer.";
  if (failure === "invalid") {
    return "Un choix n'a pas été accepté. Vérifiez votre nom (1 à 80 lettres), puis refaites vos choix.";
  }
  return "Nous n'avons pas pu enregistrer. Touchez Valider pour réessayer.";
}

/**
 * "Complétez votre compte": name, age range, gender, region, one short step each
 * (a phone of 360 px cannot hold the six regions and the name together without
 * crowding). Silent: the person reads the big labels and icons.
 */
export function ProfileStep({ initial, onDone, editing }: ProfileStepProps) {
  const [draft, setDraft] = useState<ProfileDraft>({ ...emptyDraft, ...initial });
  const [step, setStep] = useState(() => (editing ? 0 : firstOpenStep(initial)));
  const [options, setOptions] = useState<ProfileOptions | null | "loading">("loading");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Moving to another step unmounts the tapped button: bring the focus to the new title
  // (not on the first step shown, where the name field takes it).
  const heading = useRef<HTMLHeadingElement>(null);
  // The title of the name step is also the label of the field: the word is written once.
  const titleId = useId();
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    heading.current?.focus();
  }, [step]);

  useEffect(() => {
    let cancelled = false;
    void loadProfileOptions().then((loaded) => {
      if (!cancelled) setOptions(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const field = fields[step];
  const nameReady = draft.name.trim().length > 0;
  const allFilled = nameReady && draft.ageRange !== "" && draft.gender !== "" && draft.region !== "";

  function choose(code: string) {
    setProblem(null);
    setDraft((current) => ({ ...current, [field]: code }));
    // Age and gender move on by themselves; the region waits for Valider.
    if (field === "ageRange" || field === "gender") setStep((current) => current + 1);
  }

  async function submit() {
    if (saving || !allFilled) return;
    setSaving(true);
    setProblem(null);
    const outcome = await saveProfile(draft);
    setSaving(false);
    if (outcome.ok) {
      onDone(draft.name.trim());
      return;
    }
    setProblem(messageOf(outcome.failure));
    if (outcome.failure === "invalid") setStep(nameReady ? 1 : 0);
  }

  const cardClasses = "flex flex-col gap-md bg-background web:rounded-card web:border web:border-border web:p-md";

  if (options === "loading") return null;

  if (!options) {
    return (
      <div className={cardClasses}>
        <h1 className="text-title font-bold">Complétez votre compte</h1>
        <p role="alert" className="text-hint font-semibold text-error-text">
          Pas de connexion. Vérifiez votre réseau, puis touchez Réessayer.
        </p>
        <BigButton
          tone="primary"
          shape="main"
          icon={<RetryIcon />}
          label="Réessayer"
          onClick={() => {
            setOptions("loading");
            setAttempt((count) => count + 1);
          }}
        />
      </div>
    );
  }

  const list: ProfileChoice[] =
    field === "ageRange" ? options.ageRanges : field === "gender" ? options.genders : options.regions;

  return (
    <div className={cardClasses}>
      <div className="flex flex-col gap-xs">
        <div className="flex flex-wrap items-baseline justify-between gap-x-md">
          <p className="text-hint font-bold">{editing ? "Modifier mes informations" : "Complétez votre compte"}</p>
          <p className="text-hint text-muted">
            Étape {step + 1} sur {fields.length}
          </p>
        </div>
        <div role="presentation" className="grid grid-cols-4 gap-xs">
          {fields.map((name, index) => (
            <span key={name} className={`h-xs rounded-pill ${index <= step ? "bg-accent" : "bg-border-strong"}`} />
          ))}
        </div>
      </div>
      <h1 id={titleId} ref={heading} tabIndex={-1} className="text-title font-bold outline-none">
        {titles[field]}
      </h1>

      {field === "name" ? (
        <>
          <input
            type="text"
            aria-labelledby={titleId}
            autoComplete="name"
            maxLength={nameMaxLength}
            autoFocus
            value={draft.name}
            onChange={(event) => {
              setProblem(null);
              setDraft((current) => ({ ...current, name: event.target.value }));
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && nameReady) setStep(1);
            }}
            className="min-h-key rounded-control border-2 border-border-strong bg-background px-md text-label text-text"
          />
          <BigButton
            tone="primary"
            shape="main"
            icon={<CheckIcon />}
            label="Suivant"
            disabled={!nameReady}
            onClick={() => setStep(1)}
          />
        </>
      ) : (
        <>
          <p className="text-hint text-muted">{hints[field]}</p>
          <ul className="grid grid-cols-1 gap-sm web:grid-cols-2">
            {list.map((choice) => {
              const selected = draft[field] === choice.code;
              return (
                <li key={choice.code}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    disabled={saving}
                    onClick={() => choose(choice.code)}
                    className={`flex min-h-main w-full items-center gap-sm rounded-card border-2 px-md text-left text-label font-bold text-text disabled:opacity-60 ${
                      selected ? "border-primary bg-primary-soft" : "border-border-strong bg-background"
                    }`}
                  >
                    {iconOf(field, choice.code)}
                    <span className="flex-1">{choice.label}</span>
                    {selected && (
                      <span className="text-primary">
                        <CheckIcon />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {problem && (
        <p role="alert" className="text-hint font-bold text-error-text">
          {problem}
        </p>
      )}

      {field === "region" && (
        <BigButton
          tone="primary"
          shape="main"
          icon={<CheckIcon />}
          label="Valider"
          disabled={saving || !allFilled}
          onClick={() => void submit()}
        />
      )}

      {editing && step === 0 && (
        <button
          type="button"
          disabled={saving}
          onClick={editing.onCancel}
          className="flex min-h-touch items-center justify-center gap-sm rounded-pill px-md text-hint font-semibold text-muted"
        >
          <BackIcon />
          Annuler
        </button>
      )}

      {step > 0 && (
        <button
          type="button"
          disabled={saving}
          onClick={() => setStep((current) => current - 1)}
          className="flex min-h-touch items-center justify-center gap-sm rounded-pill px-md text-hint font-semibold text-muted"
        >
          <BackIcon />
          Retour
        </button>
      )}
    </div>
  );
}
