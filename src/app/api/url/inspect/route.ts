import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const url = (request.nextUrl.searchParams.get("url") || "").trim();
  if (!url) {
    return NextResponse.json({ reason: "Empty URL" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json({
      reason: `Invalid URL format ("${url.slice(0, 50)}").`,
    });
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return NextResponse.json({
      reason: `Unsupported protocol (${parsed.protocol}). Use an https:// audio link or YouTube video URL.`,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(parsed.toString(), {
      method: "HEAD",
      signal: controller.signal,
      redirect: "follow",
    });
    clearTimeout(timer);

    const contentType = res.headers.get("content-type") || "";
    const host = parsed.hostname.replace(/^www\./, "");

    if (!res.ok) {
      return NextResponse.json({
        reason: `"${host}" returned HTTP ${res.status}. Make sure the link is public and valid.`,
      });
    }

    if (contentType.includes("text/html")) {
      return NextResponse.json({
        reason: `"${host}" points to a webpage (HTML), not a direct .mp3/.m4a audio stream or supported YouTube video link. Click ••• → Edit URL to paste a YouTube video link or direct .mp3 URL.`,
      });
    }

    return NextResponse.json({
      reason: `Stream from "${host}" (${contentType || "unknown type"}) could not be played by the browser.`,
    });
  } catch {
    clearTimeout(timer);
    return NextResponse.json({
      reason: `Could not connect to "${parsed.hostname.replace(/^www\./, "")}". Check the URL in ••• → Edit URL.`,
    });
  }
}
