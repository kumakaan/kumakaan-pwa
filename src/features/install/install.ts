/**
 * Installing the app on the home screen or the desktop. Chrome, Edge, Samsung
 * Internet and Opera send "beforeinstallprompt": the event is kept and fired
 * on a tap. Browsers without that event (iOS Safari, Firefox) get no offer at
 * all. Nothing is offered once the app is installed (it runs in its own window).
 *
 * The browser sends the event once per page, sometimes before the app code is
 * loaded: installCaptureScript (install-capture.ts), inlined in the <head>,
 * keeps it on window until this module takes it over.
 */
import { useSyncExternalStore } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Set by installCaptureScript (install-capture.ts) when the events came before this module. */
type CaptureWindow = Window & { __kkInstallPrompt?: InstallPromptEvent | null; __kkInstalled?: boolean };

let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

if (typeof window !== "undefined") {
  // Take over what the <head> script caught before this module was loaded.
  const early = window as CaptureWindow;
  deferred = early.__kkInstallPrompt ?? null;
  installed = early.__kkInstalled === true;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    notify();
  });
}

function currentCanInstall(): boolean {
  return !installed && !isStandalone() && deferred !== null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True when the browser lets the app open its own install window. False while drawn on the server. */
export function useCanInstall(): boolean {
  return useSyncExternalStore(subscribe, currentCanInstall, () => false);
}

/** Opens the install window of the browser. Resolves true when the person accepted. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const event = deferred;
  await event.prompt();
  const { outcome } = await event.userChoice;
  // The browser gives the event only once. Accepted: the app is being installed,
  // so nothing is offered while waiting for "appinstalled".
  deferred = null;
  if (outcome === "accepted") installed = true;
  notify();
  return outcome === "accepted";
}
