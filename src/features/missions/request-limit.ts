/**
 * How many missions to ask the API for. The API offers first the missions with the fewest voices, so it can send
 * back the very missions still on the phone (skipped ones, for example), which are dropped after the answer. Asking
 * for as many more as the phone already holds leaves room for new ones, within the maximum the API accepts.
 * No import: this file is tested by Node alone (request-limit.test.mjs).
 */
export function missionRequestLimit(onPhone: number, batchSize: number, apiMax: number): number {
  return Math.max(1, Math.min(batchSize + Math.max(0, onPhone), apiMax));
}
