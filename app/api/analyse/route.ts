import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

const MAX_CHARS = 180_000;

export async function POST(req: NextRequest) {
  console.log("API KEY defined:", !!process.env.ANTHROPIC_API_KEY);
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const { transcript, prompt } = (await req.json()) as {
    transcript?: string;
    prompt?: string;
  };

  if (!transcript || !prompt) {
    return NextResponse.json(
      { error: "transcript and prompt are required." },
      { status: 400 }
    );
  }

  let truncated = transcript;
  let prefix = "";
  if (transcript.length > MAX_CHARS) {
    truncated = transcript.slice(0, MAX_CHARS);
    prefix = "[Note: Transcript was truncated due to length]\n\n";
  }

  try {
    const message = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      system:
        "You are an expert analyst. Answer the user's question or complete the user's request based solely on the provided transcript. Be specific and reference content from the video.",
      messages: [
        {
          role: "user",
          content: `${prompt}\n\nTranscript:\n${truncated}`,
        },
      ],
    });

    const raw = message.content[0].type === "text" ? message.content[0].text : "";
    const result = prefix + raw;

    return NextResponse.json({
      result,
      input_tokens: message.usage.input_tokens,
      output_tokens: message.usage.output_tokens,
    });
  } catch (err) {
    const e = err instanceof Error ? err : new Error(String(err));
    return NextResponse.json(
      { error: e.message, stack: e.stack },
      { status: 500 }
    );
  }
}
