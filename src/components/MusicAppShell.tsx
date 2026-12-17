"use client";

import React, { useState } from "react";
import {
  Compass,
  Download,
  FolderHeart,
  Home,
  LogIn,
  Menu,
  Radio,
} from "lucide-react";
import type { AppView } from "@/types/music";
import { MusicProvider, useMusic } from "@/context/MusicContext";
import { Sidebar } from "@/components/Sidebar";
import { PureBeatLogo } from "@/components/PureBeatLogo";
import { PlayerBar } from "@/components/PlayerBar";
import { QueueDrawer } from "@/components/QueueDrawer";
import { YouTubeMiniPlayer } from "@/components/YouTubeMiniPlayer";
import { AuthModal } from "@/components/AuthModal";
import { ProfileModal } from "@/components/ProfileModal";
import { generateUsernameAvatar } from "@/lib/avatar";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { PwaInstallUi } from "@/components/PwaInstallUi";
import SaveToFolderModal from "@/components/SaveToFolderModal";
import CaptionsDrawer from "@/components/CaptionsDrawer";
import NowPlayingModal from "@/components/NowPlayingModal";
import { HomeView } from "@/components/views/HomeView";
import { DiscoverView } from "@/components/views/DiscoverView";
import { RadioView } from "@/components/views/RadioView";
import { LibraryView } from "@/components/views/LibraryView";
import { PlaylistView } from "@/components/views/PlaylistView";

function AppShellInner() {
  const {
    toasts,
    authLoaded,
    authenticated,
    authUser,
    openAuthModal,
    openProfileModal,
  } = useMusic();
  const [activeView, setActiveView] = useState<AppView>("home");
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const pwa = usePwaInstall();

  const handleNavigate = (view: AppView, playlistId?: string) => {
    setActiveView(view);
    if (playlistId !== undefined) {
      setActivePlaylistId(playlistId);
    } else if (view !== "playlist") {
      setActivePlaylistId(null);
    }

    // Prompt first-time login when opening Add Music (library) or Search while signed out
    if (
      (view === "library" || view === "discover") &&
      authLoaded &&
      !authenticated &&
      typeof window !== "undefined"
    ) {
      const alreadyPrompted = window.sessionStorage.getItem(
        "purebeat_login_prompted"
      );
      if (!alreadyPrompted) {
        window.sessionStorage.setItem("purebeat_login_prompted", "1");
        openAuthModal();
      }
    }
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#0b0d14] text-slate-100 overflow-hidden">
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar
          activeView={activeView}
          activePlaylistId={activePlaylistId}
          onNavigate={handleNavigate}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          canInstallApp={!pwa.isStandalone}
          onInstallApp={pwa.triggerInstall}
        />

        <div className="flex-1 flex flex-col min-w-0 bg-gradient-to-b from-[#131726]/65 to-[#0b0d14]">
          {/* Mobile Top Bar */}
          <header className="lg:hidden flex items-center justify-between px-3.5 py-2.5 border-b border-white/[0.07] bg-[#0b0d14]/90 backdrop-blur-md shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2">
                <PureBeatLogo size="sm" />
                <span className="font-bold text-sm text-white">PureBeat</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!pwa.isStandalone && (
                <button
                  type="button"
                  onClick={pwa.triggerInstall}
                  title="Install PureBeat App"
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/30 text-xs font-semibold text-indigo-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-300" />
                  <span>Install</span>
                </button>
              )}

              <button
                type="button"
                onClick={authenticated && authUser ? openProfileModal : openAuthModal}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-medium text-slate-200 cursor-pointer"
              >
                {authenticated && authUser ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        authUser.picture && failedAvatarUrl !== authUser.picture
                          ? authUser.picture
                          : generateUsernameAvatar(authUser.username, authUser.name)
                      }
                      alt={authUser.name}
                      onError={() =>
                        setFailedAvatarUrl(authUser.picture || null)
                      }
                      className="w-5 h-5 rounded-full object-cover shrink-0"
                    />
                    <span className="max-w-[70px] truncate">
                      {authUser.name.split(" ")[0]}
                    </span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Log in</span>
                  </>
                )}
              </button>
            </div>
          </header>

          {/* Main View Canvas */}
          <main className="flex-1 overflow-y-auto overflow-x-hidden px-3.5 sm:px-6 lg:px-8 pt-3 sm:pt-6">
            <div className="max-w-4xl mx-auto">
              {activeView === "home" && (
                <HomeView onNavigate={handleNavigate} />
              )}
              {activeView === "discover" && (
                <DiscoverView onNavigate={handleNavigate} />
              )}
              {activeView === "radio" && <RadioView />}
              {activeView === "library" && <LibraryView />}
              {activeView === "liked" && (
                <PlaylistView mode="liked" onNavigate={handleNavigate} />
              )}
              {activeView === "playlist" && (
                <PlaylistView
                  mode="playlist"
                  playlistId={activePlaylistId}
                  onNavigate={handleNavigate}
                />
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Audio-only / optional YouTube player */}
      <YouTubeMiniPlayer />

      {/* Mini Player on mobile / Full Player Bar on desktop */}
      <PlayerBar
        queueOpen={queueOpen}
        onToggleQueue={() => setQueueOpen((o) => !o)}
      />

      {/* Mobile Bottom Navigation Bar — sits below Mini Player like Spotify */}
      <nav className="lg:hidden grid grid-cols-4 border-t border-white/[0.08] bg-[#090b11]/95 backdrop-blur-xl px-1 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] shrink-0">
        {[
          { id: "home" as AppView, label: "Home", icon: Home },
          { id: "discover" as AppView, label: "Search", icon: Compass },
          { id: "radio" as AppView, label: "Radio", icon: Radio },
          { id: "library" as AppView, label: "Library", icon: FolderHeart },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavigate(tab.id)}
              className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium cursor-pointer transition-colors ${
                active ? "text-indigo-400" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      <QueueDrawer open={queueOpen} onClose={() => setQueueOpen(false)} />

      <AuthModal />
      <ProfileModal />
      <NowPlayingModal onOpenQueue={() => setQueueOpen(true)} />
      <SaveToFolderModal />
      <CaptionsDrawer />
      <PwaInstallUi
        isStandalone={pwa.isStandalone}
        isIos={pwa.isIos}
        hasNativePrompt={pwa.hasNativePrompt}
        bannerOpen={pwa.bannerOpen}
        guideOpen={pwa.guideOpen}
        onDismissBanner={pwa.dismissBanner}
        onCloseGuide={pwa.closeGuide}
        onTriggerInstall={pwa.triggerInstall}
      />

      {toasts.length > 0 && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5 pointer-events-none max-w-[90vw]">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium shadow-xl border backdrop-blur-md max-w-xs truncate ${
                toast.type === "error"
                  ? "bg-rose-950/95 border-rose-500/40 text-rose-100"
                  : toast.type === "success"
                  ? "bg-indigo-600/95 border-indigo-400/40 text-white"
                  : "bg-[#181c2b]/95 border-white/15 text-slate-100"
              }`}
            >
              {toast.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MusicAppShell() {
  return (
    <MusicProvider>
      <AppShellInner />
    </MusicProvider>
  );
}
