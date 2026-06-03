import { NextRequest, NextResponse } from "next/server";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

function extractVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "youtu.be") {
      return parsed.pathname.slice(1).split("?")[0] || null;
    }
    if (parsed.hostname.includes("youtube.com")) {
      return parsed.searchParams.get("v");
    }
  } catch {
    // invalid URL
  }
  return null;
}

interface CaptionTrack {
  baseUrl: string;
  languageCode: string;
}

async function fetchCaptionTracks(videoId: string): Promise<CaptionTrack[]> {
  const res = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
    headers: {
      "User-Agent": USER_AGENT,
      "Accept-Language": "en-US,en;q=0.9",
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch video page (${res.status})`);
  }

  const html = await res.text();

  const marker = html.indexOf("ytInitialPlayerResponse");
  if (marker === -1) {
    throw new Error("Video unavailable or private.");
  }

  // Walk forward to the opening brace, then find its matching close
  const braceStart = html.indexOf("{", marker);
  if (braceStart === -1) throw new Error("Malformed player response.");

  let depth = 0;
  let braceEnd = braceStart;
  for (let i = braceStart; i < html.length; i++) {
    if (html[i] === "{") depth++;
    else if (html[i] === "}") {
      depth--;
      if (depth === 0) {
        braceEnd = i + 1;
        break;
      }
    }
  }

  let playerResponse: Record<string, unknown>;
  try {
    playerResponse = JSON.parse(html.slice(braceStart, braceEnd));
  } catch {
    throw new Error("Failed to parse player response.");
  }

  const tracks = (
    playerResponse?.captions as Record<string, unknown> | undefined
  )
    ?.playerCaptionsTracklistRenderer as Record<string, unknown> | undefined;

  const captionTracks = tracks?.captionTracks as CaptionTrack[] | undefined;
  return captionTracks ?? [];
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\n/g, " ");
}

async function fetchTranscriptText(trackUrl: string): Promise<string> {
  const res = await fetch(trackUrl, {
    headers: { "User-Agent": USER_AGENT },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch caption track (${res.status})`);
  }

  const xml = await res.text();

  // Classic timedtext format: <text start="..." dur="...">...</text>
  const segments: string[] = [];
  const re = /<text[^>]*>([^<]*)<\/text>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    segments.push(decodeEntities(m[1]));
  }

  // Fallback: srv3 format <p t="..." d="...">...</p>
  if (segments.length === 0) {
    const re2 = /<p[^>]*>([^<]*)<\/p>/g;
    while ((m = re2.exec(xml)) !== null) {
      segments.push(decodeEntities(m[1]));
    }
  }

  return segments.join(" ").replace(/\s+/g, " ").trim();
}

export async function POST(req: NextRequest) {
  const { url, language } = (await req.json()) as {
    url?: string;
    language?: string;
  };

  if (!url) {
    return NextResponse.json({ error: "No URL provided." }, { status: 400 });
  }

  const videoId = extractVideoId(url);
  if (!videoId) {
    return NextResponse.json(
      { error: "Invalid YouTube URL. Please use a full YouTube video link." },
      { status: 400 }
    );
  }

  const lang = language ?? "en";

  try {
    const tracks = await fetchCaptionTracks(videoId);

    if (tracks.length === 0) {
      return NextResponse.json(
        { error: "No transcript available for this video." },
        { status: 400 }
      );
    }

    let selected = tracks.find((t) => t.languageCode === lang);
    let warning: string | undefined;

    if (!selected && lang !== "en") {
      selected = tracks.find((t) => t.languageCode === "en");
      if (selected) {
        warning =
          "Transcript not available in the requested language. Falling back to English.";
      }
    }

    if (!selected) {
      selected = tracks[0];
      warning =
        "Requested language unavailable. Using the first available transcript.";
    }

    const transcript = await fetchTranscriptText(selected.baseUrl);
    const result: { transcript: string; warning?: string } = { transcript };
    if (warning) result.warning = warning;
    return NextResponse.json(result);
  } catch (err) {
    const e = err instanceof Error ? err : new Error(String(err));
    return NextResponse.json(
      { error: e.message, stack: e.stack },
      { status: 500 }
    );
  }
}
