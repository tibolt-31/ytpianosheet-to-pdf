"use client";

import { useState, useRef } from "react";

type LogLine = { message: string; level: string };
type Phase = "idle" | "running" | "done" | "error";

export default function Home() {
  const [url, setUrl] = useState("");
  const [threshold, setThreshold] = useState(0.3);

  const [phase, setPhase] = useState<Phase>("idle");
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [jobId, setJobId] = useState<string | null>(null);
  const [pages, setPages] = useState<number>(0);

  const logRef = useRef<HTMLDivElement>(null);

  function addLog(message: string, level = "info") {
    setLogs((l) => [...l, { message, level }]);
    setTimeout(() => logRef.current?.scrollTo(0, 99999), 30);
  }

  async function handleExtract() {
    if (!url.trim()) return;
    setPhase("running");
    setLogs([]);
    setJobId(null);
    setPages(0);

    const res = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, threshold }),
    });

    if (!res.body) {
      addLog("No response from server", "error");
      setPhase("error");
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split("\n\n");
      buffer = parts.pop() ?? "";

      for (const part of parts) {
        const lines = part.split("\n");
        let event = "log";
        let data = "";
        for (const line of lines) {
          if (line.startsWith("event: ")) event = line.slice(7).trim();
          if (line.startsWith("data: ")) data = line.slice(6).trim();
        }
        if (!data) continue;
        try {
          const payload = JSON.parse(data);
          if (event === "log") {
            addLog(payload.message, payload.level ?? "info");
          } else if (event === "done") {
            setJobId(payload.job_id);
            setPages(payload.pages);
            setPhase("done");
          } else if (event === "error") {
            addLog(`❌ ${payload.message}`, "error");
            setPhase("error");
          }
        } catch {}
      }
    }
  }

  const levelColor: Record<string, string> = {
    info: "text-gray-400",
    success: "text-emerald-400",
    error: "text-red-400",
    warn: "text-yellow-400",
    muted: "text-gray-600",
  };

  const canRun = phase !== "running" && url.trim().length > 0;

  return (
    <main
      className="min-h-screen flex flex-col items-center px-4 py-12"
      style={{ background: "#0d0d12" }}
    >
      {/* Header */}
      <div className="text-center mb-10">
        <p className="text-xs tracking-widest text-yellow-700 uppercase mb-2">
          ♩ Sheet Music Extractor
        </p>
        <h1 className="text-4xl font-bold text-yellow-200 tracking-tight">
          Extract Sheet Music
        </h1>
        <p className="text-sm text-gray-500 mt-2">
          Paste a YouTube URL · ffmpeg detects sheet turns · Download as PDF
        </p>
      </div>

      {/* Card */}
      <div className="w-full max-w-xl bg-[#16161e] border border-[#2a2a38] rounded-xl p-8 shadow-2xl space-y-6">
        {/* URL */}
        <div>
          <label className="block text-xs tracking-widest text-yellow-700 uppercase mb-2">
            YouTube URL
          </label>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && canRun && handleExtract()}
            placeholder="https://youtube.com/watch?v=..."
            className="w-full bg-[#0d0d12] border border-[#2a2a38] rounded-lg px-4 py-3 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-yellow-700 transition"
          />
        </div>

        {/* Threshold */}
        <div>
          <label className="block text-xs tracking-widest text-yellow-700 uppercase mb-2">
            Scene Sensitivity — {threshold}
          </label>
          <input
            type="range"
            min={0.05}
            max={0.6}
            step={0.05}
            value={threshold}
            onChange={(e) => setThreshold(parseFloat(e.target.value))}
            className="w-full accent-yellow-600"
          />
          <div className="flex justify-between text-xs text-gray-600 mt-1">
            <span>0.05 — more frames</span>
            <span>0.60 — fewer frames</span>
          </div>
          <p className="text-xs text-gray-600 mt-2">
            Lower if some sheet sections are missing · raise if you get
            duplicate pages
          </p>
        </div>

        {/* Button */}
        <button
          onClick={handleExtract}
          disabled={!canRun}
          className={`w-full py-3 rounded-lg font-semibold text-sm tracking-wide transition ${
            canRun
              ? "bg-gradient-to-r from-yellow-700 to-yellow-600 text-black hover:from-yellow-600 hover:to-yellow-500"
              : "bg-[#2a2a38] text-gray-600 cursor-not-allowed"
          }`}
        >
          {phase === "running" ? "⏳ Extracting…" : "Extract Sheet Music"}
        </button>
      </div>

      {/* Log terminal */}
      {logs.length > 0 && (
        <div
          ref={logRef}
          className="w-full max-w-xl mt-6 bg-[#0a0a10] border border-[#1e1e2a] rounded-xl p-5 font-mono text-xs max-h-56 overflow-y-auto space-y-0.5"
        >
          {logs.map((l, i) => (
            <div key={i} className={levelColor[l.level] ?? "text-gray-400"}>
              {l.message}
            </div>
          ))}
          {phase === "running" && (
            <div className="text-yellow-600 animate-pulse">▋</div>
          )}
        </div>
      )}

      {/* Done */}
      {phase === "done" && jobId && (
        <div className="w-full max-w-xl mt-6 bg-[#0f1a12] border border-[#1a3a20] rounded-xl p-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-emerald-400 font-semibold text-lg">✅ Done!</p>
            <p className="text-gray-500 text-sm mt-1">
              {pages} sheet section(s) compiled into PDF
            </p>
          </div>
          <a
            href={`/api/download/${jobId}`}
            download="sheet_music.pdf"
            className="px-6 py-3 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-sm font-semibold transition whitespace-nowrap"
          >
            ↓ Download PDF
          </a>
        </div>
      )}

      {/* Error */}
      {phase === "error" && (
        <div className="w-full max-w-xl mt-6 bg-[#1a0a0a] border border-[#3a1010] rounded-xl p-5 text-red-400 text-sm">
          Extraction failed. Check the logs above for details.
        </div>
      )}

      <p className="mt-12 text-xs text-[#2a2a38] tracking-widest">
        SHEET MUSIC EXTRACTOR · FASTAPI + NEXT.JS + FFMPEG
      </p>
    </main>
  );
}
