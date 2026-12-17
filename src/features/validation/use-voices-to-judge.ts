/**
 * The voices of a visit to the Écouter screen, in a fixed order: new batches are only added at the end. The person
 * judges the voice on screen, skips it, goes back, or opens another one from the list (D89, E1). A voice judged is
 * kept with its check until the screen is left and is never offered again (D82).
 */
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { appConfig } from "@/config/app";
import { findAround } from "@/features/navigation/find-around";
import { batchRequestLimit } from "@/features/navigation/request-limit";
import { loadVoicesToJudge, type VoiceToJudge } from "@/features/validation/validation";

/**
 * `judged`: ids judged during the visit. `failed`: ids whose audio could not be downloaded, passed over by the
 * automatic moves until the person opens them again. `chosen`: the voice the person picked in the list, null after
 * any other move; it stays on screen even when its audio cannot be downloaded.
 */
type Queue = { voices: VoiceToJudge[]; index: number; judged: string[]; failed: string[]; chosen: string | null };

function newQueue(voices: VoiceToJudge[]): Queue {
  return { voices, index: 0, judged: [], failed: [], chosen: null };
}

/** Why the first load gave nothing to judge. */
type LoadEnd = "offline" | "none" | "account-required";

export type VoicesToJudge = {
  /**
   * "done": every voice was judged and no new one came. "offline": the voices left cannot be downloaded, or the
   * list could not be loaded. "account-required": the API wants a Challenger account.
   */
  status: "loading" | "ready" | "done" | LoadEnd;
  /** The voice to judge now, when status is "ready". */
  current: VoiceToJudge | null;
  /** True when `current` was picked in the list and its audio cannot be downloaded: `open` it again to retry. */
  unavailable: boolean;
  /** The voice that follows the one on screen, fetched ahead. */
  following: VoiceToJudge | null;
  /** Every voice of the visit: those to judge and those judged during the visit. */
  voices: VoiceToJudge[];
  judged: ReadonlySet<string>;
  /** Voices still to judge, in order: for the dots of the row. */
  left: VoiceToJudge[];
  /** Shows the next (1) or previous (-1) voice to judge, going round; a whole round of "next" asks for new ones. */
  step: (direction: 1 | -1) => void;
  /** Shows the voice the person picked, when it is still to judge, and tries its download again if it failed. */
  open: (id: string) => void;
  /** After a verdict: the next voice to judge, or a new batch once every voice is judged. */
  markJudged: (id: string) => void;
  /** This audio could not be downloaded: the next voice is shown instead, unless the person picked this one. */
  markFailed: (id: string) => void;
  /** Starts again with a new list from the API. */
  reload: () => void;
};

const noVoices: VoiceToJudge[] = [];

/** `languageId` undefined: nothing is loaded (language not known yet, or no account). */
export function useVoicesToJudge(languageId: string | undefined): VoicesToJudge {
  // null until the first list is loaded.
  const [queue, setQueue] = useState<Queue | null>(null);
  const [loadEnd, setLoadEnd] = useState<LoadEnd | null>(null);
  // True while a new batch is asked for because every voice was judged.
  const [refilling, setRefilling] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const latest = useRef(queue);
  // Changes with each list: an answer for an older list is dropped.
  const generation = useRef(0);
  // A batch on its way: asked once, joined by whoever needs it meanwhile.
  const inFlight = useRef<Promise<number> | null>(null);

  useLayoutEffect(() => {
    latest.current = queue;
  }, [queue]);

  // Next.js keeps the state of a page that was left: the list is asked for again on the next visit.
  useLayoutEffect(() => {
    if (!languageId) return;
    const loading = ++generation.current;
    void (async () => {
      const list = await loadVoicesToJudge();
      if (loading !== generation.current) return;
      if (list.status !== "ready") {
        setLoadEnd(list.status);
        setQueue(newQueue([]));
        return;
      }
      setLoadEnd(list.voices.length === 0 ? "none" : null);
      setQueue(newQueue(list.voices));
    })();
    return () => {
      generation.current += 1;
      inFlight.current = null;
      setQueue(null);
      setLoadEnd(null);
      setRefilling(false);
    };
  }, [languageId, reloadKey]);

  /** Adds a new batch at the end; resolves with the number of voices added (0 when offline or nothing new). */
  const fetchMore = useCallback((): Promise<number> => {
    if (inFlight.current) return inFlight.current;
    const now = latest.current;
    if (!now) return Promise.resolve(0);
    const asked = generation.current;
    const toJudge = now.voices.filter((voice) => !now.judged.includes(voice.id)).length;
    const request = (async () => {
      // The API offers first the voices heard the least, so it can send back the very voices still on screen
      // (skipped ones): asking for as many more leaves room for new ones.
      const list = await loadVoicesToJudge(
        batchRequestLimit(toJudge, appConfig.batchSize, appConfig.batchRequestMax),
      );
      if (asked !== generation.current || list.status !== "ready") return 0;
      const known = new Set(latest.current?.voices.map((voice) => voice.id));
      const fresh = list.voices.filter((voice) => !known.has(voice.id));
      if (fresh.length > 0) {
        setQueue((shown) => {
          if (!shown) return shown;
          const listed = new Set(shown.voices.map((voice) => voice.id));
          return { ...shown, voices: [...shown.voices, ...fresh.filter((voice) => !listed.has(voice.id))] };
        });
      }
      return fresh.length;
    })();
    inFlight.current = request;
    void request.finally(() => {
      if (inFlight.current === request) inFlight.current = null;
    });
    return request;
  }, []);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const step = useCallback(
    (direction: 1 | -1) => {
      const now = latest.current;
      if (!now) return;
      const target = findAround(now.voices.length, now.index, direction, (index) => !now.judged.includes(now.voices[index].id));
      if (target === -1) return;
      // A whole round of "next": every voice was seen, new ones are asked for (added at the end).
      if (direction === 1 && target <= now.index) void fetchMore();
      const id = now.voices[target].id;
      // Voices are only added at the end: the index stays right. A voice that failed is tried again.
      setQueue(
        (shown) =>
          shown && { ...shown, index: target, chosen: null, failed: shown.failed.filter((item) => item !== id) },
      );
    },
    [fetchMore],
  );

  const open = useCallback((id: string) => {
    setQueue((shown) => {
      const index = shown?.voices.findIndex((voice) => voice.id === id) ?? -1;
      if (!shown || index === -1 || shown.judged.includes(id)) return shown;
      return { ...shown, index, chosen: id, failed: shown.failed.filter((item) => item !== id) };
    });
  }, []);

  const markJudged = useCallback(
    (id: string) => {
      const now = latest.current;
      if (!now || now.judged.includes(id)) return;
      const judged = [...now.judged, id];
      const target = findAround(now.voices.length, now.index, 1, (index) => {
        const voice = now.voices[index];
        return !judged.includes(voice.id) && !now.failed.includes(voice.id);
      });
      if (target !== -1) {
        // Back to the start: every voice was seen, new ones are asked for (added at the end).
        if (target <= now.index) void fetchMore();
        setQueue((shown) => shown && { ...shown, index: target, chosen: null, judged: [...shown.judged, id] });
        return;
      }
      // Nothing left to judge here: a new batch, then its first voice.
      const asked = generation.current;
      setRefilling(true);
      setQueue((shown) => shown && { ...shown, chosen: null, judged: [...shown.judged, id] });
      void fetchMore().then(() => {
        if (asked !== generation.current) return;
        setQueue((shown) => {
          if (!shown) return shown;
          const first = shown.voices.findIndex(
            (voice) => !shown.judged.includes(voice.id) && !shown.failed.includes(voice.id),
          );
          return first === -1 ? shown : { ...shown, index: first };
        });
        setRefilling(false);
      });
    },
    [fetchMore],
  );

  const markFailed = useCallback((id: string) => {
    setQueue((shown) => {
      if (!shown || shown.voices[shown.index]?.id !== id || shown.failed.includes(id)) return shown;
      const failed = [...shown.failed, id];
      // Picked by the person: never replaced by another voice.
      if (shown.chosen === id) return { ...shown, failed };
      const target = findAround(shown.voices.length, shown.index, 1, (index) => {
        const voice = shown.voices[index];
        return !shown.judged.includes(voice.id) && !failed.includes(voice.id);
      });
      return { ...shown, failed, index: target === -1 ? shown.index : target };
    });
  }, []);

  const judged = useMemo(() => new Set(queue?.judged), [queue?.judged]);
  const left = useMemo(
    () => queue?.voices.filter((voice) => !judged.has(voice.id)) ?? noVoices,
    [queue?.voices, judged],
  );

  const voices = queue?.voices ?? noVoices;
  const isAvailable = (voice: VoiceToJudge | undefined) =>
    voice !== undefined && !judged.has(voice.id) && !queue?.failed.includes(voice.id);
  const shown = queue ? queue.voices[queue.index] : undefined;
  const unavailable =
    shown !== undefined && shown.id === queue?.chosen && !judged.has(shown.id) && queue.failed.includes(shown.id);
  const current = shown && (unavailable || isAvailable(shown)) ? shown : null;
  const followingIndex =
    queue && current ? findAround(voices.length, queue.index, 1, (index) => isAvailable(voices[index])) : -1;

  let status: VoicesToJudge["status"];
  if (!queue || refilling) status = "loading";
  else if (loadEnd) status = loadEnd;
  else if (current) status = "ready";
  // Voices left, none of them can be downloaded now.
  else if (left.length > 0) status = "offline";
  else status = "done";

  return {
    status,
    current: status === "ready" ? current : null,
    unavailable: status === "ready" && unavailable,
    following: followingIndex === -1 ? null : voices[followingIndex],
    voices,
    judged,
    left,
    step,
    open,
    markJudged,
    markFailed,
    reload,
  };
}
