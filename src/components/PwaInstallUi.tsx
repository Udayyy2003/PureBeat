"use client";

import React from "react";
import { Download, MoreVertical, Share, Smartphone, X } from "lucide-react";
import { PureBeatLogo } from "@/components/PureBeatLogo";

interface PwaInstallUiProps {
  isStandalone: boolean;
  isIos: boolean;
  hasNativePrompt: boolean;
  bannerOpen: boolean;
  guideOpen: boolean;
  onDismissBanner: () => void;
  onCloseGuide: () => void;
  onTriggerInstall: () => void;
}

export function PwaInstallUi({
  isStandalone,
  isIos,
  hasNativePrompt,
  bannerOpen,
  guideOpen,
  onDismissBanner,
  onCloseGuide,
  onTriggerInstall,
}: PwaInstallUiProps) {
  if (isStandalone) return null;

  return (
    <>
      {/* Sleek Install App Popup Banner */}
      {bannerOpen && (
        <div className="fixed bottom-16 md:bottom-24 left-3 right-3 sm:left-auto sm:right-5 sm:w-88 z-30 rounded-2xl bg-[#15192b]/95 backdrop-blur-xl border border-indigo-400/25 shadow-2xl p-3.5 sm:p-4 text-white">
          <div className="flex items-start gap-3">
            <PureBeatLogo size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-white leading-tight">
                    Install PureBeat App
                  </p>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    Add to your phone for one-tap ad-free music during daily travel.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onDismissBanner}
                  aria-label="Dismiss install prompt"
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 mt-3">
                <button
                  type="button"
                  onClick={onTriggerInstall}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold shadow-lg shadow-indigo-500/25 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {hasNativePrompt ? "Download & Install" : "Install App"}
                </button>
                <button
                  type="button"
                  onClick={onDismissBanner}
                  className="px-3 py-1.5 rounded-full text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  Not now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Install Guide Modal (for iPhone Safari / browsers before prompt fires) */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={onCloseGuide}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#131726] border border-white/15 shadow-2xl p-5 sm:p-6 text-white space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <PureBeatLogo size="sm" />
                <div>
                  <h2 className="text-base font-bold text-white">
                    Install PureBeat
                  </h2>
                  <p className="text-xs text-slate-400">
                    Quick app setup for your device
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseGuide}
                aria-label="Close install guide"
                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIos ? (
              <ol className="space-y-3 text-xs sm:text-sm text-slate-200">
                <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                  <span className="w-5 h-5 rounded-full bg-indigo-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Tap the{" "}
                    <strong className="inline-flex items-center gap-1 text-white">
                      <Share className="w-3.5 h-3.5 text-indigo-400" /> Share
                    </strong>{" "}
                    button at the bottom of Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                  <span className="w-5 h-5 rounded-full bg-indigo-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Scroll down and tap{" "}
                    <strong className="text-white">Add to Home Screen</strong>{" "}
                    → <strong className="text-white">Add</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-xs sm:text-sm text-slate-200">
                <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                  <span className="w-5 h-5 rounded-full bg-indigo-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Tap your browser&apos;s{" "}
                    <strong className="inline-flex items-center gap-0.5 text-white">
                      <MoreVertical className="w-3.5 h-3.5 text-indigo-400" />{" "}
                      Menu
                    </strong>{" "}
                    (top right) or the{" "}
                    <strong className="inline-flex items-center gap-1 text-white">
                      <Smartphone className="w-3.5 h-3.5 text-indigo-400" />{" "}
                      Install
                    </strong>{" "}
                    icon in the address bar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                  <span className="w-5 h-5 rounded-full bg-indigo-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Select <strong className="text-white">Install app</strong>{" "}
                    or{" "}
                    <strong className="text-white">Add to Home screen</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={onCloseGuide}
              className="w-full py-2.5 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
