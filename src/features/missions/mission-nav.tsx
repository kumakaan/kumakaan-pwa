import { ItemNav } from "@/features/navigation/item-nav";

const labels = {
  nav: "Missions",
  previous: "Mission précédente",
  next: "Mission suivante",
  list: "Liste des missions",
};

type MissionNavProps = {
  /** Missions still to record, the one on screen included. */
  count: number;
  /** Place of the mission on screen among them. */
  position: number;
  /** True while recording or while a take waits for "Garder" or "Refaire": leaving would lose it. */
  locked: boolean;
  onStep: (direction: 1 | -1) => void;
  onList: () => void;
};

/** Row above the mission: previous mission, where the person is, next mission (skip this one), and the list. */
export function MissionNav(props: MissionNavProps) {
  return <ItemNav labels={labels} {...props} />;
}
