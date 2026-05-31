# Sheet Music Extractor

Extract every sheet music section from a YouTube score video and export it as a PDF.

**Stack:** Next.js · FastAPI ·  ffmpeg · yt-dlp · Docker

---

## Architecture

```
Browser → Next.js (port 3000)
              ↓ SSE proxy
          FastAPI (port 8000)
              ↓ HTTP
          yt-dlp + ffmpeg        ← video download & scene detection
```

---

## Local development

docker compose up --build

# 3. Open http://localhost:3000
```

---

## Deploying on Dokploy

Dokploy supports Docker Compose projects natively.

1. In Dokploy → **New Project** → **Docker Compose**
2. Point it at this repo (Git or upload the folder)
3. Dokploy will detect `docker-compose.yml` automatically
4. Set the exposed port to **3000** for the frontend service
5. Deploy — done!


is installed on the host. Remove the `deploy` block entirely if you want CPU-only.


---

## Tuning tips

| Situation | Fix |
|---|---|
| Missing sheet sections | Lower threshold (e.g. 0.20) |
| Too many false frames | Raise threshold (e.g. 0.40) |
| AI filtering too strict | Set confidence to `low` |
| No Ollama needed | Toggle AI off in the UI |
| Slow on CPU | Use `moondream` (lightest model) |

---

## Project structure

```
sheet-music-extractor/
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── main.py                  ← FastAPI + SSE
│   ├── extract_sheet_music.py   ← core extraction logic
│   └── requirements.txt
└── frontend/
    ├── Dockerfile
    ├── next.config.js
    ├── package.json
    └── src/app/
        ├── page.tsx             ← main UI
        ├── layout.tsx
        ├── globals.css
        └── api/
            ├── extract/route.ts         ← SSE proxy
            └── download/[jobId]/route.ts ← PDF proxy
```
