# YouTube AI Analyser

Transcribe, summarise, and analyse any YouTube video using Claude AI.

## Prerequisites

- Node.js 18+
- Python 3.9
- Vercel CLI (`npm i -g vercel`)

## Local Development Setup

```bash
# 1. Install Node dependencies
npm install

# 2. Install Python dependencies
pip install -r requirements.txt

# 3. Copy environment file and add your key
cp .env.example .env.local
# Edit .env.local and set ANTHROPIC_API_KEY=your_key_here

# 4. Run locally with Vercel dev (required for Python function)
vercel dev
```

## Adding ANTHROPIC_API_KEY to Vercel

1. Go to your project on [vercel.com](https://vercel.com)
2. Navigate to **Settings → Environment Variables**
3. Add `ANTHROPIC_API_KEY` with your Anthropic API key
4. Redeploy for the variable to take effect

## Deploy to Production

```bash
vercel --prod
```
