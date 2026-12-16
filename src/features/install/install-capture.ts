/**
 * Inline script of the <head> (root layout): the browser sends "beforeinstallprompt"
 * once per page, sometimes before the app code is loaded. This keeps the event (and
 * the "installed" signal) on window; install.ts takes it over when it loads.
 */
export const installCaptureScript =
  'window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__kkInstallPrompt=e});' +
  'window.addEventListener("appinstalled",function(){window.__kkInstalled=true;window.__kkInstallPrompt=null});';
