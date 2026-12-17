/**
 * First index from `from` in `direction` that `accepts`, going round the list and never `from` itself;
 * -1 when no other index accepts. Shared by the missions and the voices to judge.
 */
export function findAround(
  length: number,
  from: number,
  direction: 1 | -1,
  accepts: (index: number) => boolean,
): number {
  for (let offset = 1; offset < length; offset++) {
    const index = (((from + direction * offset) % length) + length) % length;
    if (accepts(index)) return index;
  }
  return -1;
}
