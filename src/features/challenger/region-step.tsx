"use client";

import { useEffect, useState } from "react";
import { BigButton } from "@/components/ui/big-button";
import { RetryIcon } from "@/components/ui/icons";
import type { Language } from "@/config/languages";
import { voicePhrases } from "@/config/voice";
import { loadRegions, readSavedRegion, saveRegion, type RegionChoice } from "@/features/challenger/regions";
import { useScreenVoice } from "@/features/voice/use-screen-voice";

type RegionStepProps = {
  language: Language;
  /** Called when the region is saved, skipped, or already known. */
  onDone: () => void;
};

/**
 * "D'où venez-vous ?": one big button per region of the API, said out loud.
 * A person who already has a region (returning account) goes straight on.
 */
export function RegionStep({ language, onDone }: RegionStepProps) {
  const voice = useScreenVoice();
  const [regions, setRegions] = useState<RegionChoice[] | null | "loading">("loading");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [saved, list] = await Promise.all([readSavedRegion(), loadRegions()]);
      if (cancelled) return;
      if (saved) {
        onDone();
        return;
      }
      setRegions(list);
      if (list) await voice.auto.speak("challenger-region", language);
      else await voice.auto.speakText(voicePhrases["judge-offline"]);
    })();
    return () => {
      cancelled = true;
      voice.stop();
    };
    // Run again only on a new attempt: onDone and language do not change meaning during the step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  async function choose(code: string) {
    if (saving) return;
    voice.stop();
    setSaving(true);
    setFailed(false);
    const saved = await saveRegion(code);
    setSaving(false);
    if (saved) {
      onDone();
      return;
    }
    setFailed(true);
    void voice.auto.speakText(voicePhrases["challenger-failed"]);
  }

  function retry() {
    setRegions("loading");
    setFailed(false);
    setAttempt((count) => count + 1);
  }

  if (regions === "loading") return null;

  return (
    <div className="flex flex-col gap-md rounded-card border border-border bg-background p-md">
      <h1 className="text-title font-bold">D&apos;où venez-vous ?</h1>
      {regions ? (
        <>
          <p className="text-hint text-muted">Touchez le nom de votre région.</p>
          <ul className="grid grid-cols-1 gap-sm web:grid-cols-2">
            {regions.map((region) => (
              <li key={region.code}>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void choose(region.code)}
                  className="flex min-h-main w-full items-center justify-center rounded-action border-2 border-border-strong bg-background px-md text-center text-label font-bold text-text disabled:opacity-60"
                >
                  {region.label}
                </button>
              </li>
            ))}
          </ul>
          {failed && (
            <p role="alert" className="text-hint font-bold text-error-text">
              {voicePhrases["challenger-failed"]}
            </p>
          )}
        </>
      ) : (
        <>
          <p role="alert" className="text-hint font-semibold text-error-text">
            {voicePhrases["judge-offline"]}
          </p>
          <BigButton tone="primary" shape="main" icon={<RetryIcon />} label="Réessayer" onClick={retry} />
        </>
      )}
      <button
        type="button"
        disabled={saving}
        onClick={onDone}
        className="flex min-h-touch items-center justify-center rounded-pill px-md text-hint font-semibold text-muted"
      >
        Plus tard
      </button>
    </div>
  );
}
