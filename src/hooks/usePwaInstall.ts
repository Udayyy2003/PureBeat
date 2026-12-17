"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "purebeat_pwa_dismissed_at";
const DISMISS_COOLDOWN_MS = 1000 * 60 * 60 * 24 * 3; // 3 days

export function usePwaInstall() {
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [hasNativePrompt, setHasNativePrompt] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register service worker for PWA installability + offline shell
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as { standalone?: boolean }).standalone);
    const ios = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

    const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || "0");
    const recentlyDismissed =
      dismissedAt > 0 && Date.now() - dismissedAt < DISMISS_COOLDOWN_MS;

    const initTimer = window.setTimeout(() => {
      setIsStandalone(standalone);
      setIsIos(ios);
      if (!standalone && !recentlyDismissed) {
        setBannerOpen(true);
      }
    }, 1200);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;
      setHasNativePrompt(true);
      if (!standalone && !recentlyDismissed) {
        setBannerOpen(true);
      }
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      setHasNativePrompt(false);
      setIsStandalone(true);
      setBannerOpen(false);
      setGuideOpen(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const dismissBanner = useCallback(() => {
    setBannerOpen(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  }, []);

  const closeGuide = useCallback(() => setGuideOpen(false), []);

  const triggerInstall = useCallback(async () => {
    const promptEvent = deferredPromptRef.current;
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === "accepted") {
          deferredPromptRef.current = null;
          setHasNativePrompt(false);
          setBannerOpen(false);
          setGuideOpen(false);
        }
        return;
      } catch {
        // Fallback to manual instructions
      }
    }
    setBannerOpen(false);
    setGuideOpen(true);
  }, []);

  return {
    isStandalone,
    isIos,
    hasNativePrompt,
    bannerOpen,
    guideOpen,
    dismissBanner,
    closeGuide,
    triggerInstall,
  };
}
