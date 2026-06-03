"use client";

import { useState, useRef } from "react";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "zh-Hans", label: "Chinese Simplified" },
  { code: "zh-Hant", label: "Chinese Traditional" },
  { code: "ms", label: "Malay" },
  { code: "ta", label: "Tamil" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "es", label: "Spanish" },
];

type Step = "idle" | "transcript" | "summarise" | "analyse" | "done";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      disabled={!text}
      className="p-1 rounded text-gray-400 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
      title="Copy to clipboard"
    >
      {copied ? (
        <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      )}
    </button>
  );
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [language, setLanguage] = useState("en");
  const [analyseEnabled, setAnalyseEnabled] = useState(false);
  const [analysisPrompt, setAnalysisPrompt] = useState("");

  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");

  const [summary, setSummary] = useState("");
  const [analysis, setAnalysis] = useState("");
  const [analysisSkipped, setAnalysisSkipped] = useState(false);

  const [inputTokens, setInputTokens] = useState(0);
  const [outputTokens, setOutputTokens] = useState(0);
  const [showCost, setShowCost] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const isLoading = step !== "idle" && step !== "done";

  const stepLabel: Record<Step, string> = {
    idle: "",
    transcript: "Fetching transcript...",
    summarise: "Generating summary...",
    analyse: "Analysing your request...",
    done: "",
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    abortRef.current = new AbortController();

    setError("");
    setWarning("");
    setSummary("");
    setAnalysis("");
    setAnalysisSkipped(false);
    setShowCost(false);
    setInputTokens(0);
    setOutputTokens(0);

    let totalInput = 0;
    let totalOutput = 0;

    try {
      setStep("transcript");
      const tRes = await fetch("/api/transcript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), language }),
        signal: abortRef.current.signal,
      });

      const tData = await tRes.json();
      if (tData.error) {
        setError(tData.error);
        setStep("idle");
        return;
      }
      if (tData.warning) setWarning(tData.warning);
      const transcript: string = tData.transcript;

      setStep("summarise");
      const sRes = await fetch("/api/summarise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript }),
        signal: abortRef.current.signal,
      });

      const sData = await sRes.json();
      if (sData.error) {
        setError(sData.error);
        setStep("idle");
        return;
      }
      setSummary(sData.summary);
      totalInput += sData.input_tokens ?? 0;
      totalOutput += sData.output_tokens ?? 0;

      if (analyseEnabled && analysisPrompt.trim()) {
        setStep("analyse");
        const aRes = await fetch("/api/analyse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript, prompt: analysisPrompt.trim() }),
          signal: abortRef.current.signal,
        });

        const aData = await aRes.json();
        if (aData.error) {
          setError(aData.error);
          setStep("done");
        } else {
          setAnalysis(aData.result);
          totalInput += aData.input_tokens ?? 0;
          totalOutput += aData.output_tokens ?? 0;
        }
      } else {
        setAnalysisSkipped(true);
      }

      setInputTokens(totalInput);
      setOutputTokens(totalOutput);
      setShowCost(true);
      setStep("done");
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError("An unexpected error occurred. Please try again.");
      setStep("idle");
    }
  };

  const estimatedCost = (inputTokens * 0.000003 + outputTokens * 0.000015).toFixed(6);

  return (
    <main className="min-h-screen bg-white px-4 py-10 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">YouTube AI Analyser</h1>
        <p className="text-gray-500 mt-1 text-sm">Transcribe, summarise, and analyse any YouTube video</p>
      </div>

      {/* Input Panel */}
      <form onSubmit={handleSubmit} className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-md p-6 mb-6">
        {/* URL Input */}
        <div className="mb-4">
          <label className="block text-sm font-semibold text-gray-700 mb-1">YouTube Video URL</label>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="w-full border border-[#E5E7EB] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            disabled={isLoading}
          />
        </div>

        {/* Language + Analyse row */}
        <div className="flex flex-col sm:flex-row gap-4 mb-4">
          <div className="flex-1">
            <label className="block text-sm font-semibold text-gray-700 mb-1">Transcript Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full border border-[#E5E7EB] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              disabled={isLoading}
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.code})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 cursor-pointer select-none text-sm text-gray-700">
              <input
                type="checkbox"
                checked={analyseEnabled}
                onChange={(e) => setAnalyseEnabled(e.target.checked)}
                disabled={isLoading}
                className="w-4 h-4 accent-blue-600"
              />
              <span className="font-medium">Analyse video based on prompt below</span>
            </label>
          </div>
        </div>

        {/* Analysis Prompt */}
        <div className="mb-5">
          <label className={`block text-sm font-semibold mb-1 ${analyseEnabled ? "text-gray-700" : "text-gray-400"}`}>
            Analysis Prompt
          </label>
          <textarea
            value={analysisPrompt}
            onChange={(e) => setAnalysisPrompt(e.target.value)}
            placeholder={"e.g. Is this stock a good investment?\nWhat are the key cooking techniques shown?"}
            rows={3}
            disabled={!analyseEnabled || isLoading}
            className={`w-full border border-[#E5E7EB] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none transition-colors ${
              !analyseEnabled
                ? "bg-[#F3F4F6] text-[#9CA3AF] cursor-not-allowed"
                : "bg-white text-gray-900"
            }`}
          />
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isLoading || !url.trim()}
          className="w-full bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-md text-sm transition-colors"
        >
          {analyseEnabled ? "Transcribe, Summarise & Analyse" : "Transcribe & Summarise"}
        </button>

        {/* Spinner + Status */}
        {isLoading && (
          <div className="flex items-center gap-2 mt-4 text-sm text-gray-600">
            <svg className="animate-spin w-4 h-4 text-blue-600 shrink-0" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            <span>{stepLabel[step]}</span>
          </div>
        )}

        {/* Warning */}
        {warning && !isLoading && (
          <p className="mt-3 text-sm text-yellow-600">{warning}</p>
        )}

        {/* Error */}
        {error && (
          <p className="mt-3 text-sm text-[#DC2626]">{error}</p>
        )}
      </form>

      {/* Output Panel */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        {/* Summary */}
        <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-md p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-bold text-gray-800">Summary</span>
            <CopyButton text={summary} />
          </div>
          <div
            className="text-sm text-gray-700 whitespace-pre-wrap min-h-[200px]"
            style={{ minHeight: 200 }}
          >
            {summary || <span className="text-gray-400">Summary will appear here</span>}
          </div>
        </div>

        {/* Analysis */}
        <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-md p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-bold text-gray-800">Analysis</span>
            <CopyButton text={analysis} />
          </div>
          <div
            className="text-sm text-gray-700 whitespace-pre-wrap min-h-[200px]"
            style={{ minHeight: 200 }}
          >
            {analysisSkipped ? (
              <span className="text-gray-500">
                Analysis skipped. Check &apos;Analyse video based on prompt below&apos; to enable.
              </span>
            ) : analysis ? (
              analysis
            ) : (
              <span className="text-gray-400">Analysis will appear here</span>
            )}
          </div>
        </div>
      </div>

      {/* Cost Footer */}
      {showCost && (
        <p className="text-sm text-[#6B7280] text-center">
          Tokens used:{" "}
          <span className="font-semibold">{inputTokens.toLocaleString()}</span> input /{" "}
          <span className="font-semibold">{outputTokens.toLocaleString()}</span> output —{" "}
          Estimated cost:{" "}
          <span className="font-semibold">${estimatedCost} USD</span>
        </p>
      )}
    </main>
  );
}
