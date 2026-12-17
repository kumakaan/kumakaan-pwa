import type { ReactNode } from "react";
import { LargeIcon, MicIcon, SpeakerIcon } from "@/components/ui/icons";
import type { Mission } from "@/features/missions/missions";
import { DoneMark, TileList } from "@/features/navigation/tile-list";

/** Missions told by a voice to listen to first show a speaker; the others a microphone. */
function listensFirst(mission: Mission): boolean {
  return mission.kind === "ecouter_repeter" || mission.kind === "repondre_question";
}

/**
 * What the tile of a mission shows: the picture with a small `badge` disc, or a disc with a speaker or a microphone
 * and the text under it. Once done, the check takes the place of the disc (over a paler picture); the text keeps its
 * full contrast. Also used by the voices to judge, which show the mission they answer.
 */
export function MissionTileContent({
  mission,
  done,
  badge = <MicIcon />,
}: {
  mission: Mission;
  done: boolean;
  badge?: ReactNode;
}) {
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
          <span className="absolute bottom-sm right-sm flex rounded-full bg-primary p-xs text-on-primary">{badge}</span>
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

/** Tiles of the missions on the phone, recognised by their picture or icon, without reading. */
export function MissionList({ missions, done, onOpen }: MissionListProps) {
  return (
    <TileList
      items={missions}
      done={done}
      label={(position) => `Mission ${position}`}
      doneLabel="enregistrée"
      content={(mission, isDone) => <MissionTileContent mission={mission} done={isDone} />}
      onOpen={onOpen}
    />
  );
}
