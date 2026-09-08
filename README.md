# NoteTaker

Fullstack web app for college students: record or upload a lecture, transcribe it, and turn it into structured study notes.

**Stack:** React frontend + Express API + PostgreSQL. Transcription and note formatting use Groq (Whisper + Llama). Auth is Google sign-in. Audio is discarded after transcription.

> The frontend UI is not in the repo yet. The Express API, Prisma schema, and Docker Postgres setup are in place.

## Project layout

```
backend/          Express API (auth, folders, notes, transcribe, export)
  prisma/         users, folders, notes
  src/
frontend/         (coming next — Vite + React + Tailwind)
docker-compose.yml
```

## Setup

1. Copy `.env.example` to `.env` and fill in `GROQ_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `JWT_SECRET`.

2. Start Postgres and install dependencies:

```bash
docker compose up -d
npm install
npm run install:all
npm run db:migrate
```

3. Google OAuth (Web application):

- Authorized JavaScript origin: `http://localhost:5173`
- Authorized redirect URI: `http://localhost:5173/auth/google/callback`

4. Run the API:

```bash
npm run dev --prefix backend
```

The API listens on `http://localhost:3001`.
