import { EarIcon, LargeIcon } from "@/components/ui/icons";
import { MissionTileContent } from "@/features/missions/mission-list";
import { DoneMark, TileList } from "@/features/navigation/tile-list";
import type { VoiceToJudge } from "@/features/validation/validation";

/** A voice is recognised by the mission it answers (D81); without one, by an ear. */
function VoiceTileContent({ voice, judged }: { voice: VoiceToJudge; judged: boolean }) {
  if (voice.mission) return <MissionTileContent mission={voice.mission} done={judged} badge={<EarIcon />} />;
  return (
    <span className="flex size-full items-center justify-center p-sm">
      {judged ? (
        <DoneMark />
      ) : (
        <span className="flex rounded-full bg-surface p-sm text-primary">
          <LargeIcon>
            <EarIcon />
          </LargeIcon>
        </span>
      )}
    </span>
  );
}

type VoiceListProps = {
  voices: VoiceToJudge[];
  /** Voices judged during the visit: shown with a check, no longer tappable. */
  judged: ReadonlySet<string>;
  onOpen: (id: string) => void;
};

/** Tiles of the voices to judge, recognised by the picture or icon of their mission, without reading. */
export function VoiceList({ voices, judged, onOpen }: VoiceListProps) {
  return (
    <TileList
      items={voices}
      done={judged}
      label={(position) => `Voix ${position}`}
      doneLabel="jugée"
      content={(voice, isJudged) => <VoiceTileContent voice={voice} judged={isJudged} />}
      onOpen={onOpen}
    />
  );
}
