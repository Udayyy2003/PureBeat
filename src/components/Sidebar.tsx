"use client";

import React, { useState } from "react";
import {
  Compass,
  Download,
  Folder,
  FolderHeart,
  Heart,
  Home,
  LogIn,
  Plus,
  Radio,
  X,
} from "lucide-react";
import type { AppView } from "@/types/music";
import { useMusic } from "@/context/MusicContext";
import { PureBeatLogo } from "@/components/PureBeatLogo";
import { generateUsernameAvatar } from "@/lib/avatar";

interface SidebarProps {
  activeView: AppView;
  activePlaylistId: string | null;
  onNavigate: (view: AppView, playlistId?: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
}

export function Sidebar({
  activeView,
  activePlaylistId,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  canInstallApp = false,
  onInstallApp,
}: SidebarProps) {
  const {
    playlists,
    createPlaylist,
    likedTracks,
    localTracks,
    urlTracks,
    authenticated,
    authUser,
    openAuthModal,
    openProfileModal,
  } = useMusic();
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const pl = createPlaylist(newName);
    setNewName("");
    setCreating(false);
    onNavigate("playlist", pl.id);
    onCloseMobile();
  };

  const navItems: {
    id: AppView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "home", label: "Home", icon: Home },
    { id: "discover", label: "Search", icon: Compass },
    { id: "radio", label: "Radio", icon: Radio },
    {
      id: "library",
      label: "My Music",
      icon: FolderHeart,
      badge: localTracks.length + urlTracks.length || undefined,
    },
    {
      id: "liked",
      label: "Liked Songs",
      icon: Heart,
      badge: likedTracks.length || undefined,
    },
  ];

  const content = (
    <div className="flex flex-col h-full bg-[#0d1018] border-r border-white/[0.07] w-60 select-none">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 pt-5 pb-5">
        <div className="flex items-center gap-2.5">
          <PureBeatLogo size="md" />
          <div>
            <h1 className="font-bold text-base tracking-tight text-white leading-none">
              PureBeat
            </h1>
            <p className="text-[11px] text-slate-400 mt-1">Ad-Free Music</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Nav */}
      <nav className="px-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-indigo-500/15 text-white"
                  : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 ${
                    active ? "text-indigo-400" : "text-slate-400"
                  }`}
                />
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-white/[0.07] text-slate-300 tabular-nums">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Folders Header */}
      <div className="mt-7 px-5 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Folders
        </span>
        <button
          type="button"
          onClick={() => setCreating((c) => !c)}
          title="New folder"
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {creating && (
        <form onSubmit={handleCreate} className="px-3 mt-2 flex gap-1.5">
          <input
            type="text"
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Folder name..."
            className="flex-1 min-w-0 bg-[#131622] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="px-2.5 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer"
          >
            Add
          </button>
        </form>
      )}

      {/* Playlists List */}
      <div className="mt-2 px-3 flex-1 overflow-y-auto space-y-0.5 pb-4">
        {playlists.map((pl) => {
          const active =
            activeView === "playlist" && activePlaylistId === pl.id;
          return (
            <button
              key={pl.id}
              type="button"
              onClick={() => {
                onNavigate("playlist", pl.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm transition-colors cursor-pointer ${
                active
                  ? "bg-indigo-500/15 text-indigo-200 font-medium"
                  : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Folder
                  className={`w-3.5 h-3.5 shrink-0 ${
                    active ? "text-indigo-400" : "text-slate-500"
                  }`}
                />
                <span className="truncate">{pl.name}</span>
              </span>
              <span className="text-xs font-mono text-slate-500 tabular-nums ml-2">
                {pl.trackIds.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Install App Button & Account Pill */}
      <div className="p-3 border-t border-white/[0.07] space-y-2">
        {canInstallApp && onInstallApp && (
          <button
            type="button"
            onClick={() => {
              onInstallApp();
              onCloseMobile();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/25 text-left transition-colors cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-indigo-500 text-white flex items-center justify-center shrink-0">
              <Download className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                Install App
              </p>
              <p className="text-[10px] text-indigo-200 truncate">
                Save to phone or PC
              </p>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (authenticated && authUser) {
              openProfileModal();
            } else {
              openAuthModal();
            }
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-left transition-colors cursor-pointer"
        >
          {authenticated && authUser ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  authUser.picture ||
                  generateUsernameAvatar(authUser.username, authUser.name)
                }
                alt={authUser.name}
                className="w-8 h-8 rounded-full object-cover shrink-0 bg-indigo-500/20"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">
                  {authUser.name}
                </p>
                <p className="text-[10px] text-indigo-300 truncate">
                  @{authUser.username} · Edit profile
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="w-7 h-7 rounded-full bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
                <LogIn className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">
                  Log in to PureBeat
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  Account &amp; song search
                </p>
              </div>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-full">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
