import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { PureBeatLogo } from "@/components/PureBeatLogo";

export const metadata: Metadata = {
  title: "Privacy Policy — PureBeat",
  description:
    "How PureBeat handles account data, Google OAuth youtube.readonly access, local audio files, and Firebase Firestore storage.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#0b0d14] text-slate-200 px-4 sm:px-6 py-8 sm:py-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <header className="flex items-center justify-between gap-4 border-b border-white/10 pb-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <PureBeatLogo size="sm" />
            <span className="font-bold text-lg text-white group-hover:text-indigo-300 transition-colors">
              PureBeat
            </span>
          </Link>
          <div className="flex items-center gap-4 text-xs sm:text-sm font-medium">
            <Link
              href="/terms"
              className="text-slate-400 hover:text-white transition-colors"
            >
              Terms of Service
            </Link>
            <Link
              href="/"
              className="px-3.5 py-1.5 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white transition-colors"
            >
              Open App
            </Link>
          </div>
        </header>

        <main className="space-y-6 text-sm sm:text-base leading-relaxed text-slate-300">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Privacy Policy
            </h1>
            <p className="text-xs text-slate-400 mt-1.5">
              Last updated: December 17, 2026
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">
              1. Information PureBeat Collects
            </h2>
            <p>
              PureBeat is a personal, ad-free music organizer and streaming
              player. When you create an account or sign in, we process only the
              information needed to provide your library and playback features:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
              <li>
                <strong>Account &amp; Profile Details:</strong> Your display
                name, username, email address, optional uploaded profile photo
                (or auto-generated username icon), and securely hashed password
                and recovery PIN.
              </li>
              <li>
                <strong>Music Library Data:</strong> Folders you create, liked
                songs, track order, and saved stream links or song metadata.
              </li>
              <li>
                <strong>Google Sign-In &amp; YouTube Read-Only Access:</strong>{" "}
                If you choose <em>Continue with Google</em>, PureBeat requests
                your basic profile info and{" "}
                <code className="text-indigo-300">youtube.readonly</code>{" "}
                permission solely to search YouTube songs in the background on
                your behalf. PureBeat never sees your Google password and never
                edits, uploads to, or deletes anything on your Google or YouTube
                account.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">
              2. Local Audio Files
            </h2>
            <p>
              Audio files (MP3, M4A, WAV, OGG, FLAC) that you import from your
              phone or computer remain strictly on your device inside your
              browser&apos;s IndexedDB storage and are never uploaded to
              PureBeat servers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">
              3. How Data Is Stored &amp; Protected
            </h2>
            <p>
              Account profiles, hashed credentials (using salted{" "}
              <code className="text-indigo-300">scrypt</code>), and synced music
              folders are stored in Google Firebase Cloud Firestore. Session
              authentication uses an encrypted, HTTP-only cookie (
              <code className="text-indigo-300">purebeat_auth</code>). PureBeat
              does not serve third-party advertising or sell personal data.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">
              4. Google API Services User Data Policy
            </h2>
            <p>
              PureBeat&apos;s use and transfer of information received from
              Google APIs adheres to the{" "}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-400 underline hover:text-indigo-300"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">
              5. Your Choices &amp; Contact
            </h2>
            <p>
              You can edit your display name, change or reset your profile photo,
              update your password, delete folders, or sign out at any time
              inside the app. You may also revoke Google access at any time from
              your{" "}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-400 underline hover:text-indigo-300"
              >
                Google Account Permissions
              </a>{" "}
              page. For privacy questions or account deletion requests, contact{" "}
              <a
                href="mailto:udayp1298@gmail.com"
                className="text-indigo-400 underline hover:text-indigo-300"
              >
                udayp1298@gmail.com
              </a>
              .
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
