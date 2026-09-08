# NoteTaker

Web app for college students: record or upload a lecture, transcribe it, and turn it into structured study notes.

**Stack:** React (Vite) + Express + PostgreSQL. Transcription and note formatting use Groq (Whisper + Llama). Auth is Google sign-in. Audio is discarded after transcription — only the transcript and notes are stored.

## Project layout

```
backend/               Express API
  prisma/              users, folders, notes
  src/routes/          auth, folders, notes, transcribe
  src/services/        Groq Whisper + note formatting, PDF export
frontend/              Vite + React + Tailwind
  src/components/      recorder, sidebar, editor
docker-compose.yml     local Postgres
```

## Setup

1. Copy `.env.example` to `.env` and fill in:

   - `GROQ_API_KEY` from [console.groq.com/keys](https://console.groq.com/keys)
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` from a Google Cloud OAuth **Web** client
   - `JWT_SECRET` (any long random string)

2. Google OAuth authorized URLs:

   - JavaScript origin: `http://localhost:5173`
   - Redirect URI: `http://localhost:5173/auth/google/callback`

3. Start Postgres (Docker if you have it, or any local Postgres matching `DATABASE_URL`):

```bash
docker compose up -d
# or: createdb notetaker  (after creating the role in .env)
```

Then install and run:

```bash
npm install
npm run install:all
npm run db:migrate
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Sign in, hit record (or upload mp3/wav/m4a), and wait for the formatted note.

The API is at `http://localhost:3001`. Vite proxies `/api` and `/auth` during development.

## How it works

1. The browser captures mic audio (pause/resume, timer, waveform) and cuts it into ~15s WAV chunks, or decodes an uploaded file the same way.
2. Each chunk is sent to Groq Whisper. By the time you press Stop, most of the lecture is already transcribed.
3. The full transcript is sent to Llama on Groq, which returns exam-ready Markdown (TL;DR, headings, bolded terms, action items).
4. The note is saved to Postgres under your account. You can edit it, file it in a folder, and export Markdown or PDF.

Audio never stays on the server.
