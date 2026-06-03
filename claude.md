Build a full-stack web app using Next.js (App Router) that transcribes
YouTube videos, summarises the transcript, and optionally analyses it
using Claude AI.

## Stack
- Frontend + Backend: Next.js (App Router), deployed on Vercel
- Styling: Tailwind CSS, IBM Plex Sans font (via Google Fonts)
- AI: Anthropic Claude API (claude-sonnet-4-20250514)
- Transcript: youtube-transcript-api via Python Vercel serverless function
- No database required

## Layout (single page, clean minimal design)

### Input Panel (top section, full width)
- App title: "YouTube AI Analyser"
- Subtitle: "Transcribe, summarise, and analyse any YouTube video"
- Text input: "YouTube Video URL" (full width)
  Placeholder: "https://www.youtube.com/watch?v=..."

- Row with two controls side by side:
    Left: Dropdown — "Transcript Language"
          Options:
            English (en) — default
            Chinese Simplified (zh-Hans)
            Chinese Traditional (zh-Hant)
            Malay (ms)
            Tamil (ta)
            Japanese (ja)
            Korean (ko)
            French (fr)
            German (de)
            Spanish (es)

    Right: Checkbox — "Analyse video based on prompt below"
          Default: unchecked
          When unchecked:
            - Analysis prompt textarea is greyed out and disabled
            - /api/analyse is NOT called
            - Token cost only reflects /api/summarise call
          When checked:
            - Analysis prompt textarea is enabled
            - Both /api/summarise and /api/analyse are called
            - Full token cost displayed

- Text area — "Analysis Prompt"
  Placeholder: "e.g. Is this stock a good investment? 
  What are the key cooking techniques shown?"
  3 rows height
  Disabled and greyed out when checkbox is unchecked
  Enabled when checkbox is checked

- Submit button (full width, blue #2563EB):
  Label when checkbox unchecked: "Transcribe & Summarise"
  Label when checkbox checked: "Transcribe, Summarise & Analyse"

- Loading spinner with sequential status text while processing:
  Always shown:
    Step 1: "Fetching transcript..."
    Step 2: "Generating summary..."
  Only shown when checkbox is checked:
    Step 3: "Analysing your request..."

- Error message area below submit button:
  Show in red for: invalid URL, no transcript available,
  private video, language unavailable (with fallback notice)

### Output Panel (below input, two columns on desktop, stacked on mobile)

Left output box — "Summary"
  - Section label: "Summary"
  - Copy-to-clipboard icon button top-right of box
    On click: copies text, icon changes to checkmark for 2 seconds then reverts
  - Read-only text area (auto height, min 200px)
  - Shows Claude-generated summary of the transcript
  - Placeholder when empty: "Summary will appear here"

Right output box — "Analysis"
  - Section label: "Analysis"
  - Copy-to-clipboard icon button top-right of box
    Same copy behaviour as Summary box
  - Read-only text area (auto height, min 200px)
  - When checkbox unchecked after submit:
    Shows: "Analysis skipped. Check 'Analyse video based on prompt 
    below' to enable."
  - When checkbox checked after submit:
    Shows Claude analysis based on user prompt
  - Placeholder before any submit: "Analysis will appear here"

### Cost Footer (below both output boxes)
  Shown only after results are returned, small grey text
  "Tokens used: X input / Y output — Estimated cost: $Z USD"
  Calculate: (input_tokens * 0.000003) + (output_tokens * 0.000015)
  Accumulate tokens across all API calls made in that submission
  Reset to hidden on each new submission until results return

## API Routes (Next.js App Router)

### POST /api/transcript
- Accepts: { url: string, language: string }
- Extracts video ID from full YouTube URL
  Handle both formats:
    https://www.youtube.com/watch?v=VIDEO_ID
    https://youtu.be/VIDEO_ID
- Calls api/transcript.py Python serverless function
- Passes language code to youtube-transcript-api
- If requested language unavailable, falls back to English and
  returns a warning string alongside the transcript:
  { transcript: string, warning?: string }
- On error returns: { error: string }
- Handle: invalid URL, no transcript, private video

### POST /api/summarise
- Accepts: { transcript: string }
- If transcript exceeds 180,000 characters, truncate at 180,000
  and prepend to output: "[Note: Transcript was truncated due to length]"
- Calls Claude API:
    model: claude-sonnet-4-20250514
    max_tokens: 1024
    System: "You are an expert summariser. Provide a clear, structured 
    summary of the following transcript. Use bullet points for key points. 
    Keep it concise but comprehensive."
    User: "Transcript:\n<transcript>"
- Returns: { summary: string, input_tokens: number, output_tokens: number }

### POST /api/analyse
- Accepts: { transcript: string, prompt: string }
- Same 180,000 character truncation logic as /api/summarise
- Calls Claude API:
    model: claude-sonnet-4-20250514
    max_tokens: 1024
    System: "You are an expert analyst. Answer the user's question or 
    complete the user's request based solely on the provided transcript. 
    Be specific and reference content from the video."
    User: "<user prompt>\n\nTranscript:\n<transcript>"
- Returns: { result: string, input_tokens: number, output_tokens: number }

## Python Serverless Function
- File: api/transcript.py
- Vercel Python runtime 3.9
- Uses youtube-transcript-api
- Accepts: url, language via POST JSON body
- Joins all transcript segments into a single clean string
- Returns JSON: { transcript: string } or { error: string }
  with optional { warning: string } if language fallback occurred

## Vercel Configuration
- vercel.json must declare Python runtime for api/transcript.py:
  {
    "functions": {
      "api/transcript.py": {
        "runtime": "vercel-python@3.9"
      }
    }
  }

## Environment Variables
- ANTHROPIC_API_KEY
- Add to .env.local for local development
- Add to Vercel project settings for deployment
- Include .env.example with: ANTHROPIC_API_KEY=your_key_here

## File Structure
/app
  layout.tsx          (IBM Plex Sans font import, global metadata)
  page.tsx            (main UI, all state logic)
  globals.css
/app/api
  /transcript/route.ts    (calls transcript.py, returns transcript)
  /summarise/route.ts     (calls Claude summarise)
  /analyse/route.ts       (calls Claude analyse)
/api
  transcript.py           (Python serverless function)
requirements.txt
package.json
.env.example
vercel.json
README.md

## UI Style
- White background (#FFFFFF)
- Light grey dividers and card borders (1px #E5E7EB)
- Background of input/output sections: #F9FAFB
- IBM Plex Sans throughout (Google Fonts)
- Bold for section labels and key figures
- Primary button: #2563EB, white text, rounded-md
- Disabled textarea: background #F3F4F6, text #9CA3AF
- Error text: #DC2626
- Cost footer: #6B7280, text-sm
- No heavy shadows
- Mobile responsive: single column on screens below 768px

## README must include
- Prerequisites (Node.js, Python 3.9, Vercel CLI)
- Local development setup:
    npm install
    pip install -r requirements.txt
    cp .env.example .env.local
    vercel dev
- How to add ANTHROPIC_API_KEY in Vercel dashboard
- How to deploy: vercel --prod