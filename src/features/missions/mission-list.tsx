import { CheckIcon, LargeIcon, MicIcon, SpeakerIcon } from "@/components/ui/icons";
import type { Mission } from "@/features/missions/missions";

/** Missions told by a voice to listen to first show a speaker; the others a microphone. */
function listensFirst(mission: Mission): boolean {
  return mission.kind === "ecouter_repeter" || mission.kind === "repondre_question";
}

/** Check of a mission recorded during the visit. */
function DoneMark() {
  return (
    <span className="flex rounded-full bg-primary p-sm text-on-primary">
      <LargeIcon>
        <CheckIcon />
      </LargeIcon>
    </span>
  );
}

/**
 * What the tile shows: the picture, or a disc with a speaker or a microphone and the text under it. Once done,
 * the check takes the place of the disc (over a paler picture); the text keeps its full contrast.
 */
function TileContent({ mission, done }: { mission: Mission; done: boolean }) {
  if (mission.imageUrl) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element -- picture kept on the phone, no resizing needed */}
        <img src={mission.imageUrl} alt="" className={`size-full object-cover ${done ? "opacity-60" : ""}`} />
        {done ? (
          <span className="absolute inset-none flex items-center justify-center">
            <DoneMark />
          </span>
        ) : (
          <span className="absolute bottom-sm right-sm flex rounded-full bg-primary p-xs text-on-primary">
            <MicIcon />
          </span>
        )}
      </>
    );
  }
  return (
    <span className="flex size-full flex-col items-center justify-center gap-sm p-sm text-center">
      {done ? (
        <DoneMark />
      ) : (
        <span className="flex rounded-full bg-surface p-sm text-primary">
          <LargeIcon>{listensFirst(mission) ? <SpeakerIcon /> : <MicIcon />}</LargeIcon>
        </span>
      )}
      {mission.text && <span className="line-clamp-2 text-hint font-semibold">{mission.text}</span>}
    </span>
  );
}

type MissionListProps = {
  missions: Mission[];
  /** Missions recorded during the visit: shown with a check, no longer tappable. */
  done: ReadonlySet<string>;
  onOpen: (id: string) => void;
};

/**
 * Tiles of the missions on the phone, recognised by their picture or icon, without reading. A tap opens the
 * mission. A mission recorded during the visit keeps its place with a check until the screen is left.
 */
export function MissionList({ missions, done, onOpen }: MissionListProps) {
  return (
    <ul className="grid grid-cols-2 gap-md web:grid-cols-4">
      {missions.map((mission, index) => {
        const label = `Mission ${index + 1}`;
        return (
          <li key={mission.id}>
            {done.has(mission.id) ? (
              <div className="relative flex aspect-square w-full overflow-hidden rounded-card bg-primary-soft text-text">
                <TileContent mission={mission} done />
                <span className="sr-only">{label}, enregistrée</span>
              </div>
            ) : (
              <button
                type="button"
                aria-label={label}
                onClick={() => onOpen(mission.id)}
                className="relative flex aspect-square w-full overflow-hidden rounded-card border border-border-strong bg-background text-text"
              >
                <TileContent mission={mission} done={false} />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
