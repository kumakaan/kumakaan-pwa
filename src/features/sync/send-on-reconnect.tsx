"use client";

import { useEffect } from "react";
import { sendPending } from "./send-queue";

/** Sends the waiting voices at start and when the connection returns (MOB-03). */
export function SendOnReconnect() {
  useEffect(() => {
    const catchUp = () => void sendPending();
    catchUp();
    window.addEventListener("online", catchUp);
    return () => window.removeEventListener("online", catchUp);
  }, []);

  return null;
}
