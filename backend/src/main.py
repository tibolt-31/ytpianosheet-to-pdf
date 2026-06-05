"""
Sheet Music Extractor — FastAPI backend
Streams extraction logs via SSE, serves the finished PDF.
"""

import asyncio
import json
import os
import tempfile
import uuid
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

from . import extract_sheet_music as extractor

OUTPUT_DIR = Path(os.getenv("OUTPUT_DIR", "/tmp/sheet-music"))
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Sheet Music Extractor API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ExtractRequest(BaseModel):
    url: str
    threshold: float = 0.30


# ── SSE helper ───────────────────────────────────────────────────────────────


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


# ── Extraction generator ─────────────────────────────────────────────────────


def run_extraction(request: ExtractRequest, job_id: str):
    out_path = OUTPUT_DIR / f"{job_id}.pdf"

    def log(msg: str, level: str = "info"):
        return sse("log", {"message": msg, "level": level})

    try:
        yield log("🚀 Starting extraction…")

        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)

            # Step 1 – Download
            yield log("📥 Downloading video with yt-dlp…")
            try:
                video = extractor.download_video(request.url, tmp_path)
                yield log(f"✅ Downloaded: {video.name}", "success")
            except Exception as e:
                yield sse("error", {"message": f"Download failed: {e}"})
                return

            # Step 2 – Scene detection
            yield log(f"🎬 Detecting scene changes (threshold={request.threshold})…")
            try:
                frames = extractor.extract_scene_frames(
                    video, tmp_path, request.threshold
                )
                yield log(f"✅ {len(frames)} scene(s) detected", "success")
            except Exception as e:
                yield sse("error", {"message": f"Frame extraction failed: {e}"})
                return

            if not frames:
                yield sse(
                    "error",
                    {
                        "message": "No scene changes detected. Try lowering the threshold."
                    },
                )
                return

            # Step 3 – PDF
            yield log(f"📄 Building PDF with {len(frames)} page(s)…")
            try:
                extractor.build_pdf(frames, out_path, request.url)
                yield log("✅ PDF ready!", "success")
            except Exception as e:
                yield sse("error", {"message": f"PDF generation failed: {e}"})
                return

        yield sse("done", {"job_id": job_id, "pages": len(frames)})

    except Exception as e:
        yield sse("error", {"message": f"Unexpected error: {e}"})


# ── Routes ───────────────────────────────────────────────────────────────────


@app.post("/extract")
async def extract(request: ExtractRequest):
    job_id = str(uuid.uuid4())

    async def event_stream():
        for chunk in run_extraction(request, job_id):
            yield chunk
            await asyncio.sleep(0)

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.get("/download/{job_id}")
async def download(job_id: str):
    pdf = OUTPUT_DIR / f"{job_id}.pdf"
    if not pdf.exists():
        raise HTTPException(status_code=404, detail="PDF not found.")
    return FileResponse(
        path=str(pdf), media_type="application/pdf", filename="sheet_music.pdf"
    )


@app.get("/health")
async def health():
    return {"status": "ok"}
