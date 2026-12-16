/**
 * The languages offered to the person. They come from the API, in its order,
 * so a language added in the back-office appears without changing the app.
 * The last list received is kept in Dexie for use without a connection; a
 * phone that never received one has no list at all and the screen says so
 * (nothing is invented).
 */
import { useEffect, useSyncExternalStore } from "react";
import { audioFolderOf, type Language } from "@/config/languages";
import { api, apiFileUrl } from "@/lib/api/client";
import { db, type LanguageRow } from "@/lib/db/database";

type LanguagesState = {
  list: readonly Language[];
  /** True once the API answered during this visit: the list is then the truth. */
  fresh: boolean;
  /** True once the phone and the API were both asked: an empty list is then a real "none". */
  settled: boolean;
  /** True when the API answered during this visit, even with no language: an empty list is then not a lost connection. */
  reached: boolean;
};

const initialState: LanguagesState = { list: [], fresh: false, settled: false, reached: false };
let state = initialState;
const listeners = new Set<() => void>();
let loading: Promise<void> | null = null;

function setState(next: LanguagesState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function fromRow(row: LanguageRow): Language {
  return {
    id: row.code,
    label: row.name,
    spokenName: row.nativeName,
    nameAudioUrl: apiFileUrl(row.nameAudioPath),
    audioFolder: audioFolderOf(row.code),
  };
}

async function load(): Promise<void> {
  if (!state.fresh) {
    const rows = await db.language.orderBy("position").toArray();
    if (rows.length > 0) setState({ ...state, list: rows.map(fromRow) });
  }
  try {
    const { data } = await api.GET("/api/v1/languages");
    // An empty answer would leave the person with nothing to choose: keep what is shown.
    if (!data || data.length === 0) {
      setState({ ...state, settled: true, reached: data !== undefined });
      return;
    }
    const rows: LanguageRow[] = data.map((item, position) => ({
      code: item.code,
      name: item.name,
      nativeName: item.nativeName,
      nameAudioPath: item.nameAudioUrl,
      position,
    }));
    await db.transaction("rw", db.language, async () => {
      await db.language.clear();
      await db.language.bulkPut(rows);
    });
    setState({ list: rows.map(fromRow), fresh: true, settled: true, reached: true });
  } catch {
    // No connection: the list on the phone stays.
    setState({ ...state, settled: true, reached: false });
  }
}

/** Reads the list kept on the phone, then asks the API. Safe to call often. */
export function refreshLanguages(): Promise<void> {
  loading ??= load().finally(() => {
    loading = null;
  });
  return loading;
}

/** The languages to offer, and whether the API confirmed them during this visit. */
export function useLanguages(): LanguagesState {
  const current = useSyncExternalStore(subscribe, () => state, () => initialState);
  useEffect(() => {
    void refreshLanguages();
    const retry = () => void refreshLanguages();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);
  return current;
}
