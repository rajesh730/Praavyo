'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Download, Share, X } from 'lucide-react';

/**
 * "Install the app", offered as one small button inside each shell's top bar
 * rather than a full-width strip over every page.
 *
 * The browser fires `beforeinstallprompt` once per page load, often before any
 * top bar has rendered, so the event is caught here at module level (see
 * `InstallPromptCapture`, mounted in the root layout) and shared with every
 * button through a tiny store.
 *
 * Never fakes a download: Android/desktop Chrome show the button only once the
 * browser has accepted the manifest and service worker. iPhone/iPad have no
 * install event, so the button explains "Add to Home Screen" instead.
 */

let deferredPrompt = null;
let installed = false;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installed = true;
    emit();
  });
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether this is the installed app, not a page in a browser. */
export const isInstalledApp = () => window.matchMedia('(display-mode: standalone), (display-mode: minimal-ui)').matches || Boolean(window.navigator.standalone);

/** "prompt" (browser can install), "ios" (show the hint) or "" (hide). */
function readMode() {
  if (installed || isInstalledApp()) return '';
  if (deferredPrompt) return 'prompt';
  return /iPad|iPhone|iPod/.test(window.navigator.userAgent) ? 'ios' : '';
}

/** Opens the browser's own install question. It can be used once, whatever the person chose. */
async function askBrowser() {
  const prompt = deferredPrompt;
  if (!prompt) return;
  prompt.prompt();
  await prompt.userChoice.catch(() => null);
  deferredPrompt = null;
  emit();
}

export function useInstallApp() {
  return { mode: useSyncExternalStore(subscribe, readMode, () => ''), install: askBrowser };
}

/** Mount once, early, so the install event is never missed. Renders nothing. */
export function InstallPromptCapture() {
  return null;
}

/** `buttonClassName` draws a normal button in a page, which has the iPhone steps written beside it. */
export default function InstallAppButton({ className = '', buttonClassName = '' }) {
  const { mode } = useInstallApp();
  const [showHint, setShowHint] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!showHint) return undefined;
    const close = (event) => {
      if (!wrapRef.current?.contains(event.target)) setShowHint(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [showHint]);

  if (!mode) return null;

  async function install() {
    if (mode === 'ios') {
      setShowHint((open) => !open);
      return;
    }
    await askBrowser();
  }

  if (buttonClassName) {
    return mode === 'prompt' ? <button type="button" onClick={install} className={buttonClassName}><Download aria-hidden="true" /> Install Praavyo</button> : null;
  }

  return (
    <span ref={wrapRef} className={`install-app cas-print-hide ${className}`}>
      <button type="button" onClick={install} className="install-app-btn" aria-expanded={mode === 'ios' ? showHint : undefined}>
        <Download aria-hidden="true" />
        <span>Install app</span>
      </button>
      {showHint && (
        <span className="install-app-hint" role="status">
          Tap <Share aria-label="Share" className="install-app-inline-icon" /> then “Add to Home Screen”.
          <button type="button" onClick={() => setShowHint(false)} aria-label="Close">
            <X aria-hidden="true" />
          </button>
        </span>
      )}
    </span>
  );
}
