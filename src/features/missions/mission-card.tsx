import { BigButton } from "@/components/ui/big-button";
import { SpeakerIcon } from "@/components/ui/icons";
import { SoundBars } from "@/components/ui/waves";
import type { Mission } from "@/features/missions/missions";

/**
 * Picture, text and instruction of a mission, with a button to hear the instruction again (only when the
 * mission has its audio). Shared by the
 * Parler and Écouter screens. Without `onReplay` (Écouter: the person only listens and judges), only the
 * picture and the text are shown: no "speak" instruction and no second listen button.
 */
export function MissionCard({
  mission,
  onReplay,
  ownVoice = false,
  playing = false,
}: {
  mission: Mission;
  onReplay?: () => void;
  /** A take is waiting: the button plays the person's own voice, even when the mission has no audio. */
  ownVoice?: boolean;
  playing?: boolean;
}) {
  const showReplay = ownVoice || !!mission.audioUrl;
  const replayLabel = ownVoice ? "Réécouter ma voix" : "Réécouter la consigne";
  const replayIcon = playing ? <SoundBars /> : <SpeakerIcon />;
  if (!onReplay) {
    // A mission with neither picture nor text (listen and repeat) has nothing to show here.
    if (!mission.imageUrl && !mission.text) return null;
    return (
      <section className="overflow-hidden rounded-card border border-border bg-background">
        {mission.imageUrl && (
          // Flatter than on Parler: on a phone the voice to judge and Oui / Non must stay close to the picture.
          // eslint-disable-next-line @next/next/no-img-element -- picture kept on the phone, no resizing needed
          <img src={mission.imageUrl} alt={mission.imageAlt} className="aspect-16/9 w-full object-cover web:aspect-4/3" />
        )}
        {mission.text && <p className="p-md text-center text-title font-bold">{mission.text}</p>}
      </section>
    );
  }
  return (
    <section className="overflow-hidden rounded-card border border-border bg-background">
      {mission.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- picture kept on the phone, no resizing needed
        <img src={mission.imageUrl} alt={mission.imageAlt} className="aspect-4/3 w-full object-cover" />
      )}
      <div className={`flex flex-col gap-md ${mission.imageUrl ? "p-md" : "items-center p-lg text-center"}`}>
        {mission.text && <p className="text-title font-bold">{mission.text}</p>}
        {mission.imageUrl ? (
          <div className="flex items-center gap-md">
            <p className="flex-1 text-label font-bold">{mission.instruction}</p>
            {showReplay && (
              <button
                type="button"
                onClick={onReplay}
                aria-label={replayLabel}
                className="flex size-touch shrink-0 items-center justify-center rounded-control bg-primary text-on-primary"
              >
                {replayIcon}
              </button>
            )}
          </div>
        ) : (
          <>
            <p className="text-label font-bold">{mission.instruction}</p>
            {showReplay && (
              <BigButton
                tone="primary"
                shape="wide"
                icon={replayIcon}
                label={ownVoice ? "Réécouter ma voix" : "Écouter"}
                onClick={onReplay}
              />
            )}
          </>
        )}
      </div>
    </section>
  );
}
