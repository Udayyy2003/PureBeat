# PureBeat — Ad-Free Personal Music App

A 100% free, ad-free personal music web application built with **Next.js (App Router, TypeScript)** and **Tailwind CSS**, ready to deploy on **Vercel Hobby (Free) Tier** with zero paid services required.

## Why PureBeat?

- **Zero Ads & Zero Subscriptions:** No audio ads, no popups, no paid plan needed.
- **Strict List Order Playback:** Shuffle is **OFF by default**. Playlists and queues always play strictly in the exact order you arrange them (drag-and-drop or Up/Down arrows).
- **Audio-Only Song Search & Playback:** Search full-length songs directly (plus Audius, Internet Archive, and Live Radio), and paste YouTube song/mix links or direct `.mp3` URLs without opening video popups by default.
- **Volume Boost (100%–250%):** Built-in Web Audio gain + anti-clipping limiter for extra loudness on local files, Audius, and Archive tracks.
- **Personal Offline Library:** Upload MP3, M4A, WAV, FLAC, or OGG files (or entire folders) stored persistently in your browser's `IndexedDB`, plus JSON backup/restore.
- **Mobile & Desktop Ready:** Responsive Midnight Indigo UI built for mobile phones, tablets, and desktop browsers.

## Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel (Free Hobby Plan)

1. Push this repository to GitHub (`https://github.com/Udayyy2003/PureBeat`).
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. For Google Sign-In background YouTube search, add free Google Cloud OAuth credentials in `.env.local` (for local dev) and Vercel Environment Variables:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `AUTH_SECRET` (optional random string)
   - Authorized redirect URIs in Google Cloud Console: `http://localhost:3000/api/auth/google/callback` and `https://<your-vercel-domain>/api/auth/google/callback`
4. Click **Deploy**.
