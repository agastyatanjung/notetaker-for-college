import { Router } from "express";
import multer from "multer";
import {
  transcribeAudio,
  formatTranscriptWithTimestamps,
} from "../services/ai.js";

export const transcribeRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

transcribeRouter.post("/chunk", upload.single("audio"), async (req, res) => {
  if (!req.file?.buffer) {
    return res.status(400).json({ error: "Audio is required" });
  }
  const offset = Number(req.body?.offsetSeconds || 0) || 0;
  try {
    const { text, segments } = await transcribeAudio(
      req.file.buffer,
      req.file.originalname || "chunk.wav"
    );
    const stamped = formatTranscriptWithTimestamps(segments, offset);
    res.json({
      text,
      transcript: stamped || text,
      segments: segments.map((s) => ({
        ...s,
        start: s.start + offset,
        end: s.end + offset,
      })),
    });
  } catch (err) {
    console.error("Transcription failed:", err);
    res.status(502).json({ error: "Transcription failed. Check your Groq key and try again." });
  }
});
