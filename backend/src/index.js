import "./loadEnv.js";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import passport from "passport";
import { authRouter } from "./routes/auth.js";
import { foldersRouter } from "./routes/folders.js";
import { notesRouter } from "./routes/notes.js";
import { transcribeRouter } from "./routes/transcribe.js";
import { requireAuth } from "./middleware/auth.js";

const app = express();
const port = Number(process.env.PORT) || 3001;
const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

app.use(
  cors({
    origin: clientUrl,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: "2mb" }));
app.use(passport.initialize());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/auth", authRouter);
app.use("/api/folders", requireAuth, foldersRouter);
app.use("/api/notes", requireAuth, notesRouter);
app.use("/api/transcribe", requireAuth, transcribeRouter);

app.use((err, _req, res, _next) => {
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: "Audio file is too large (max 25 MB). Record live for long lectures." });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
});

app.listen(port, () => {
  console.log(`NoteTaker API on http://localhost:${port}`);
});
