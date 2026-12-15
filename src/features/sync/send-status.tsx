"use client";

import { liveQuery } from "dexie";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { CheckIcon, ClockIcon, CrossIcon, PhoneIcon } from "@/components/ui/icons";
import { voicePhrases } from "@/config/voice";
import { db, type RecordingRow, type UploadStatus } from "@/lib/db/database";

/** The latest voice kept on the phone, updated as it is sent; null before the first one. */
export function useLastRecording(): RecordingRow | null {
  const [recording, setRecording] = useState<RecordingRow | null>(null);
  useEffect(() => {
    const subscription = liveQuery(() => db.recording.orderBy("recordedAt").last()).subscribe({
      next: (row) => setRecording(row ?? null),
    });
    return () => subscription.unsubscribe();
  }, []);
  return recording;
}

/** How many voices this phone kept since midnight (shown as a small encouragement). */
export function useRecordingsToday(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const subscription = liveQuery(() => {
      const midnight = new Date();
      midnight.setHours(0, 0, 0, 0);
      return db.recording.where("recordedAt").aboveOrEqual(midnight.toISOString()).count();
    }).subscribe({ next: setCount });
    return () => subscription.unsubscribe();
  }, []);
  return count;
}

function subscribeConnection(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const statusIcons: Record<UploadStatus, ReactNode> = {
  local: <PhoneIcon />,
  pending: <ClockIcon />,
  sent: <CheckIcon />,
  refused: <CrossIcon />,
};

const statusTexts: Record<UploadStatus, string> = {
  local: "Gardé sur le téléphone",
  pending: "En attente d'envoi",
  sent: "Envoyé",
  refused: "Pas accepté, à refaire",
};

/** Small icon and short text telling where the last voice is (MOB-04). */
export function SendStatus({ status }: { status: UploadStatus }) {
  const isOnline = useSyncExternalStore(
    subscribeConnection,
    () => navigator.onLine,
    () => true,
  );
  const text =
    !isOnline && (status === "local" || status === "pending")
      ? voicePhrases["no-connection"]
      : statusTexts[status];
  return (
    <p className="flex items-center justify-center gap-sm text-hint text-muted" role="status">
      {statusIcons[status]}
      {text}
    </p>
  );
}
