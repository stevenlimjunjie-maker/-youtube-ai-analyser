import { NextRequest, NextResponse } from "next/server";
import {
  YoutubeTranscript,
  YoutubeTranscriptVideoUnavailableError,
  YoutubeTranscriptDisabledError,
  YoutubeTranscriptNotAvailableError,
  YoutubeTranscriptNotAvailableLanguageError,
} from "youtube-transcript";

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
  let warning: string | undefined;

  try {
    let entries;

    try {
      entries = await YoutubeTranscript.fetchTranscript(videoId, { lang });
    } catch (err) {
      if (!(err instanceof YoutubeTranscriptNotAvailableLanguageError)) throw err;

      if (lang !== "en") {
        try {
          entries = await YoutubeTranscript.fetchTranscript(videoId, { lang: "en" });
          warning = "Transcript not available in the requested language. Falling back to English.";
        } catch (err2) {
          if (!(err2 instanceof YoutubeTranscriptNotAvailableLanguageError)) throw err2;
          entries = await YoutubeTranscript.fetchTranscript(videoId);
          warning = "Requested language unavailable. Using the first available transcript.";
        }
      } else {
        entries = await YoutubeTranscript.fetchTranscript(videoId);
        warning = "Requested language unavailable. Using the first available transcript.";
      }
    }

    const transcript = entries.map((e) => e.text).join(" ").trim();
    const result: { transcript: string; warning?: string } = { transcript };
    if (warning) result.warning = warning;
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof YoutubeTranscriptVideoUnavailableError) {
      return NextResponse.json(
        { error: "Video is unavailable or private." },
        { status: 400 }
      );
    }
    if (err instanceof YoutubeTranscriptDisabledError) {
      return NextResponse.json(
        { error: "Transcripts are disabled for this video." },
        { status: 400 }
      );
    }
    if (
      err instanceof YoutubeTranscriptNotAvailableError ||
      err instanceof YoutubeTranscriptNotAvailableLanguageError
    ) {
      return NextResponse.json(
        { error: "No transcript available for this video." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to fetch transcript." },
      { status: 500 }
    );
  }
}
