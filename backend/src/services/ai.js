import Groq from "groq-sdk";

let client;

function groq() {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is not set");
  }
  if (!client) {
    client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return client;
}

const WHISPER_PROMPT =
  "This is a clear English lecture or study-session transcript, using proper capitalization and punctuation.";

export async function transcribeAudio(buffer, filename = "audio.wav") {
  const file = new File([buffer], filename);
  const result = await groq().audio.transcriptions.create({
    file,
    model: "whisper-large-v3",
    language: "en",
    response_format: "verbose_json",
    prompt: WHISPER_PROMPT,
  });

  const segments = (result.segments || []).map((s) => ({
    start: s.start ?? 0,
    end: s.end ?? 0,
    text: (s.text || "").trim(),
  }));

  return {
    text: (result.text || "").trim(),
    segments,
  };
}

export function formatTranscriptWithTimestamps(segments, offsetSeconds = 0) {
  if (!segments?.length) return "";
  return segments
    .filter((s) => s.text)
    .map((s) => {
      const t = Math.max(0, (s.start || 0) + offsetSeconds);
      return `[${formatTs(t)}] ${s.text}`;
    })
    .join("\n");
}

function formatTs(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const NOTE_SYSTEM_PROMPT = `You convert college lecture and study-session transcripts into notes a diligent student would actually use to study for an exam.

Faithfulness
- Use only what is in the transcript. Do not invent facts, names, dates, formulas, readings, or claims.
- If the speaker is unsure, hedged, or the audio seems unclear, keep that uncertainty. Never "fill in" missing material.
- Drop filler (um, uh, like, you know), false starts, and repetition — keep the meaning.

Shape of the notes
- Sound like clean handwritten class notes, not a transcript and not an essay.
- Skimmable: short headings, bullets, whitespace.
- Exam-ready: definitions, distinctions, and "this will be on the test" cues the speaker actually said.

Required Markdown structure
1. A single H1 title: short, specific, 5–12 words. No quotes.
2. **TL;DR** — 2–4 sentences. The whole session in one glance.
3. Body — H2/H3 headings that follow the session's actual flow. Bullets for details. Numbered steps only for real sequences.
4. Key terms: **bold the term** the first time it appears, then a concise definition in the speaker's sense (not a textbook definition you recall).
5. **Action items** — homework, exams, deadlines, follow-ups the speaker mentioned. Omit this section if there are none.
6. **Open questions** — only if the speaker raised unresolved questions. Omit otherwise.

Do not dump the transcript. Do not wrap the whole answer in a code fence. Do not add a preamble.`;

export async function formatNotes(transcript) {
  const completion = await groq().chat.completions.create({
    model: "llama-3.3-70b-versatile",
    temperature: 0.2,
    messages: [
      { role: "system", content: NOTE_SYSTEM_PROMPT },
      {
        role: "user",
        content:
          "Turn the following transcript into structured study notes.\n\n---\n" +
          transcript,
      },
    ],
  });

  const markdown = completion.choices[0]?.message?.content?.trim() || "";
  const title = extractTitle(markdown) || defaultTitle();
  return { title, content: markdown };
}

function extractTitle(markdown) {
  const match = markdown.match(/^#\s+(.+)$/m);
  return match ? match[1].trim().slice(0, 120) : null;
}

function defaultTitle() {
  const now = new Date();
  return `Notes — ${now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}
