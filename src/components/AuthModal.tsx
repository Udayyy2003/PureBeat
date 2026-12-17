"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, X } from "lucide-react";
import { useMusic } from "@/context/MusicContext";
import { PureBeatLogo } from "@/components/PureBeatLogo";

type AuthMode = "login" | "signup" | "forgot";

function AuthModalInner() {
  const { closeAuthModal, authConfigured, updateAuthUser, pushToast } = useMusic();

  const [mode, setMode] = useState<AuthMode>("login");
  const [identifier, setIdentifier] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryPin, setRecoveryPin] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setSuccessMsg(null);
    setPassword("");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = (await res.json()) as {
        error?: string;
        user?: Parameters<typeof updateAuthUser>[0];
      };
      if (!res.ok || !data.user) {
        setErrorMsg(data.error || "Incorrect username or password.");
        return;
      }
      updateAuthUser(data.user);
      closeAuthModal();
      pushToast(`Welcome back, ${data.user.name}!`, "success");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          username,
          email,
          password,
          recoveryPin,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        user?: Parameters<typeof updateAuthUser>[0];
      };
      if (!res.ok || !data.user) {
        setErrorMsg(data.error || "Could not create account.");
        return;
      }
      updateAuthUser(data.user);
      closeAuthModal();
      pushToast(`Welcome to PureBeat, ${data.user.name}!`, "success");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          recoveryPin,
          newPassword: password,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Could not reset password.");
        return;
      }
      setMode("login");
      setPassword("");
      setRecoveryPin("");
      setSuccessMsg(data.message || "Password updated! Please log in.");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const heading =
    mode === "login"
      ? "Log in to PureBeat"
      : mode === "signup"
      ? "Sign up for PureBeat"
      : "Reset your password";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        onClick={closeAuthModal}
      />
      <div className="relative z-10 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#121212] border border-white/10 shadow-2xl px-6 sm:px-10 py-7 sm:py-8 text-white">
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close login modal"
          className="absolute right-4 top-4 p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Centered PureBeat Logo + Title */}
        <div className="flex flex-col items-center text-center mb-6">
          <PureBeatLogo size="md" />
          <h2 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-white mt-3">
            {heading}
          </h2>
        </div>

        {/* Spotify-style Error Banner */}
        {errorMsg && (
          <div className="mb-5 flex items-center gap-2.5 px-4 py-2.5 rounded-md bg-[#e91429] text-white text-xs sm:text-sm font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-5 flex items-center gap-2.5 px-4 py-2.5 rounded-md bg-emerald-600 text-white text-xs sm:text-sm font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Continue with Google Button ONLY (on Login & Signup) */}
        {mode !== "forgot" && authConfigured && (
          <>
            <a
              href="/api/auth/google"
              className="w-full flex items-center justify-center gap-3 py-2.5 px-5 rounded-full border border-white/30 hover:border-white bg-transparent hover:bg-white/[0.04] text-sm font-bold text-white transition-colors"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              <span>Continue with Google</span>
            </a>

            <div className="my-6 border-t border-white/15" />
          </>
        )}

        {/* LOGIN FORM */}
        {mode === "login" && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-white mb-1.5">
                Email or username
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Email or username"
                className="w-full rounded-md bg-[#121212] border border-white/30 focus:border-white px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-white mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-md bg-[#121212] border border-white/30 focus:border-white px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 rounded-full bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white font-bold py-3 text-sm transition-transform active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Log In
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => switchMode("forgot")}
                className="text-sm font-semibold text-white underline hover:text-indigo-300 cursor-pointer"
              >
                Forgot your password?
              </button>
            </div>

            <div className="pt-4 border-t border-white/10 text-center text-sm text-neutral-400">
              Don&apos;t have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className="font-semibold text-white underline hover:text-indigo-300 cursor-pointer"
              >
                Sign up for PureBeat
              </button>
            </div>
          </form>
        )}

        {/* SIGNUP FORM */}
        {mode === "signup" && (
          <form onSubmit={handleSignup} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-white mb-1">
                Display name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-md bg-[#121212] border border-white/30 focus:border-white px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-white mb-1">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="uday2003"
                className="w-full rounded-md bg-[#121212] border border-white/30 focus:border-white px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
              />
              <p className="text-[11px] text-neutral-400 mt-1">
                Creates your profile icon automatically
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-white mb-1">
                Email address
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="w-full rounded-md bg-[#121212] border border-white/30 focus:border-white px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-white mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-md bg-[#121212] border border-white/30 focus:border-white px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-white mb-1">
                Recovery PIN
              </label>
              <input
                type="text"
                required
                minLength={4}
                value={recoveryPin}
                onChange={(e) => setRecoveryPin(e.target.value)}
                placeholder="4+ digit PIN (for password reset)"
                className="w-full rounded-md bg-[#121212] border border-white/30 focus:border-white px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 rounded-full bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white font-bold py-3 text-sm transition-transform active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Sign Up
            </button>

            <div className="pt-4 border-t border-white/10 text-center text-sm text-neutral-400">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="font-semibold text-white underline hover:text-indigo-300 cursor-pointer"
              >
                Log in
              </button>
            </div>
          </form>
        )}

        {/* FORGOT PASSWORD FORM */}
        {mode === "forgot" && (
          <form onSubmit={handleForgot} className="space-y-4">
            <p className="text-xs text-neutral-400 text-center -mt-2 mb-2">
              Enter your email or username and Recovery PIN to set a new password.
            </p>

            <div>
              <label className="block text-xs font-bold text-white mb-1.5">
                Email or username
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Email or username"
                className="w-full rounded-md bg-[#121212] border border-white/30 focus:border-white px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-white mb-1.5">
                Recovery PIN
              </label>
              <input
                type="text"
                required
                minLength={4}
                value={recoveryPin}
                onChange={(e) => setRecoveryPin(e.target.value)}
                placeholder="Your 4+ digit PIN"
                className="w-full rounded-md bg-[#121212] border border-white/30 focus:border-white px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-white mb-1.5">
                New password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-md bg-[#121212] border border-white/30 focus:border-white px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 rounded-full bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white font-bold py-3 text-sm transition-transform active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Reset Password
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="text-sm font-semibold text-white underline hover:text-indigo-300 cursor-pointer"
              >
                Back to Log in
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function AuthModal() {
  const { authModalOpen } = useMusic();
  if (!authModalOpen) return null;
  return <AuthModalInner />;
}
