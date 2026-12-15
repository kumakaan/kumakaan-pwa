"use client";

import { useEffect } from "react";
import { readStoredLanguageId, verifySession } from "@/features/contributor/contributor";
import { syncLanguagePack } from "@/features/languages/language-pack";
import { sendPending } from "./send-queue";
import { sendPendingVotes } from "./send-votes";

/**
 * At start and when the connection returns: checks the session with the API,
 * keeps the language pack up to date, then sends the waiting voices (MOB-03). The check comes first so a phone
 * the API no longer knows is not registered again behind the person's back.
 */
export function SendOnReconnect() {
  useEffect(() => {
    const catchUp = () => {
      const languageId = readStoredLanguageId();
      if (languageId) void syncLanguagePack(languageId);
      void verifySession()
        .then(sendPending)
        .then(sendPendingVotes);
    };
    catchUp();
    window.addEventListener("online", catchUp);
    return () => window.removeEventListener("online", catchUp);
  }, []);

  return null;
}
