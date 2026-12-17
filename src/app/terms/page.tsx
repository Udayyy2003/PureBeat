import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { PureBeatLogo } from "@/components/PureBeatLogo";

export const metadata: Metadata = {
  title: "Terms of Service — PureBeat",
  description:
    "Terms of Service for using PureBeat personal music player and organizer.",
};

export default function TermsOfServicePage() {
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
              href="/privacy"
              className="text-slate-400 hover:text-white transition-colors"
            >
              Privacy Policy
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
              Terms of Service
            </h1>
            <p className="text-xs text-slate-400 mt-1.5">
              Last updated: December 17, 2026
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing or using PureBeat (
              <span className="text-white">purebeat.vercel.app</span>), you
              agree to these Terms of Service and our{" "}
              <Link
                href="/privacy"
                className="text-indigo-400 underline hover:text-indigo-300"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">
              2. Personal Use &amp; Accounts
            </h2>
            <p>
              PureBeat is provided free of charge for personal audio playback,
              ordered folder organization, and music discovery. You are
              responsible for keeping your account password and Recovery PIN
              confidential and for content you organize or import into your
              personal library.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">
              3. Third-Party Media &amp; Services
            </h2>
            <p>
              PureBeat integrates with third-party public services and user
              links (such as YouTube, Audius, Internet Archive, Radio Browser,
              and LRCLIB lyrics). All third-party streams, videos, thumbnails,
              and lyrics remain the property of their respective owners and
              subject to their terms.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">
              4. Service Availability &amp; Disclaimer
            </h2>
            <p>
              PureBeat is provided &quot;as is&quot; without warranties of any
              kind. Features, external search providers, or availability may
              change or be updated over time.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-white">5. Contact</h2>
            <p>
              For support or questions about these terms, reach out at{" "}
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
