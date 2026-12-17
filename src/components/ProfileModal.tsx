"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  RotateCcw,
  X,
} from "lucide-react";
import type { PureBeatUser } from "@/types/music";
import { useMusic } from "@/context/MusicContext";
import { generateUsernameAvatar } from "@/lib/avatar";

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const size = 224;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function ProfileModalInner({ user }: { user: PureBeatUser }) {
  const {
    closeProfileModal,
    updateAuthUser,
    logoutGoogle,
    authConfigured,
    pushToast,
  } = useMusic();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState(user.name);
  const [pendingPicture, setPendingPicture] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const [passwordSection, setPasswordSection] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [recoveryPin, setRecoveryPin] = useState("");
  const [showPw, setShowPw] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fallbackAvatar = generateUsernameAvatar(user.username, name);
  const previewSrc =
    pendingPicture === "reset"
      ? fallbackAvatar
      : pendingPicture || (!imgError && user.picture) || fallbackAvatar;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setPendingPicture(dataUrl);
      setImgError(false);
    } catch {
      setErrorMsg("Could not process this photo. Try another JPG or PNG image.");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          ...(pendingPicture ? { picture: pendingPicture } : {}),
          ...(passwordSection && newPassword
            ? { currentPassword, newPassword }
            : {}),
          ...(passwordSection && recoveryPin.trim()
            ? { recoveryPin: recoveryPin.trim() }
            : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        user?: PureBeatUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setErrorMsg(data.error || "Could not update profile.");
        return;
      }
      updateAuthUser(data.user);
      pushToast("Profile saved", "success");
      closeProfileModal();
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        onClick={closeProfileModal}
      />
      <div className="relative z-10 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#121212] border border-white/10 shadow-2xl p-6 text-white">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">Edit Profile</h2>
          <button
            type="button"
            onClick={closeProfileModal}
            aria-label="Close profile modal"
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 flex items-center gap-2 px-3.5 py-2.5 rounded-md bg-[#e91429] text-white text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          {/* Profile Photo Upload + Reset Icon */}
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewSrc}
                alt={name}
                onError={() => setImgError(true)}
                className="w-20 h-20 rounded-full object-cover ring-2 ring-white/15 bg-indigo-500/20"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Upload profile photo"
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white flex items-center justify-center shadow-lg cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-sm font-bold text-white truncate">
                @{user.username}
              </p>
              <p className="text-xs text-neutral-400 truncate">{user.email}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                >
                  Upload Photo
                </button>
                {(user.customPhoto || (pendingPicture && pendingPicture !== "reset")) && (
                  <button
                    type="button"
                    onClick={() => setPendingPicture("reset")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/15 text-xs text-neutral-300 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Auto Icon
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Display Name */}
          <div>
            <label className="block text-xs font-bold text-white mb-1.5">
              Display name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your display name"
              className="w-full rounded-md bg-[#1a1a1a] border border-white/25 focus:border-white px-3.5 py-2.5 text-sm text-white focus:outline-none"
            />
          </div>

          {/* Google Search Link Status */}
          {authConfigured && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">
                  YouTube Background Search
                </p>
                <p className="text-[11px] text-neutral-400">
                  {user.googleConnected
                    ? "Google account connected"
                    : "Connect Google to search YouTube directly"}
                </p>
              </div>
              {user.googleConnected ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 shrink-0">
                  <Check className="w-3.5 h-3.5" />
                  Active
                </span>
              ) : (
                <a
                  href="/api/auth/google"
                  className="px-3 py-1.5 rounded-full bg-white text-black text-xs font-bold hover:bg-neutral-200 shrink-0"
                >
                  Connect
                </a>
              )}
            </div>
          )}

          {/* Reset / Change Password Section */}
          <div className="border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => setPasswordSection((v) => !v)}
              className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-300 hover:text-indigo-200 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {user.hasPassword
                ? "Reset / Change Password"
                : "Set a Password for Email Login"}
            </button>

            {passwordSection && (
              <div className="mt-3 space-y-3 p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                {user.hasPassword && (
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                      Current password
                    </label>
                    <input
                      type={showPw ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="w-full rounded-md bg-[#121212] border border-white/20 px-3 py-2 text-xs text-white focus:outline-none focus:border-white"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      type={showPw ? "text" : "password"}
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full rounded-md bg-[#121212] border border-white/20 px-3 py-2 pr-9 text-xs text-white focus:outline-none focus:border-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white cursor-pointer"
                    >
                      {showPw ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                    Recovery PIN (optional update)
                  </label>
                  <input
                    type="text"
                    value={recoveryPin}
                    onChange={(e) => setRecoveryPin(e.target.value)}
                    placeholder="4+ digit PIN for Forgot Password"
                    className="w-full rounded-md bg-[#121212] border border-white/20 px-3 py-2 text-xs text-white focus:outline-none focus:border-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={logoutGoogle}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 text-xs font-bold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-full bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white font-bold py-2.5 text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ProfileModal() {
  const { profileModalOpen, authUser } = useMusic();
  if (!profileModalOpen || !authUser) return null;
  return <ProfileModalInner key={authUser.id} user={authUser} />;
}
