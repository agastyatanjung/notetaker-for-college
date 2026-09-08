import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { fileToChunks, LiveRecorder } from "../lib/audio.js";

const MAX_IN_FLIGHT = 4;

export default function Recorder({ folderId, onCreated }) {
  const [state, setState] = useState("idle");
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [live, setLive] = useState("");
  const [error, setError] = useState("");
  const recRef = useRef(null);
  const piecesRef = useRef([]);
  const inflightRef = useRef(0);
  const waitersRef = useRef([]);
  const elapsedRef = useRef(0);
  const timerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => () => {
    clearInterval(timerRef.current);
    recRef.current?.stop?.();
  }, []);

  function assemble() {
    return piecesRef.current.filter(Boolean).join("\n\n").trim();
  }

  function startTimer() {
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
    }, 1000);
  }

  function pauseTimer() {
    clearInterval(timerRef.current);
  }

  async function acquire() {
    if (inflightRef.current >= MAX_IN_FLIGHT) {
      await new Promise((resolve) => waitersRef.current.push(resolve));
    }
    inflightRef.current += 1;
  }

  function release() {
    inflightRef.current -= 1;
    const next = waitersRef.current.shift();
    if (next) next();
  }

  async function sendChunk({ blob, index, offsetSeconds, filename }) {
    await acquire();
    try {
      const data = await api.transcribeChunk(blob, offsetSeconds, filename);
      piecesRef.current[index] = data.transcript || data.text || "";
      setLive(assemble());
    } catch (err) {
      setError(err.message || "A chunk failed to transcribe");
    } finally {
      release();
    }
  }

  async function drain() {
    while (inflightRef.current > 0) {
      await new Promise((r) => setTimeout(r, 80));
    }
  }

  async function startRecording() {
    setError("");
    setLive("");
    piecesRef.current = [];
    elapsedRef.current = 0;
    setElapsed(0);
    const rec = new LiveRecorder({
      chunkSeconds: 15,
      onLevel: setLevel,
      onChunk: (chunk) => sendChunk(chunk),
    });
    recRef.current = rec;
    try {
      await rec.start();
    } catch {
      setError("Microphone access is required to record.");
      return;
    }
    setState("recording");
    startTimer();
  }

  function pause() {
    recRef.current?.pause();
    pauseTimer();
    setState("paused");
    setLevel(0);
  }

  function resume() {
    recRef.current?.resume();
    startTimer();
    setState("recording");
  }

  async function stopAndCreate() {
    pauseTimer();
    setState("busy");
    setError("");
    try {
      await recRef.current?.stop();
      recRef.current = null;
      await drain();
      const transcript = assemble();
      if (!transcript) {
        setState("idle");
        setError("Nothing was transcribed. Try recording a bit longer.");
        return;
      }
      const note = await api.createNote({
        transcript,
        folderId: folderId && folderId !== "unfiled" ? folderId : null,
      });
      resetIdle();
      onCreated(note);
    } catch (err) {
      setState("idle");
      setError(err.message || "Could not create notes");
    }
  }

  function resetIdle() {
    setState("idle");
    setLive("");
    setElapsed(0);
    elapsedRef.current = 0;
    setLevel(0);
    piecesRef.current = [];
  }

  async function onUpload(file) {
    if (!file) return;
    setError("");
    setLive("");
    piecesRef.current = [];
    setState("busy");
    try {
      let chunks;
      try {
        chunks = await fileToChunks(file, 15);
      } catch {
        chunks = [{ blob: file, index: 0, offsetSeconds: 0, filename: file.name }];
      }
      if (!chunks.length) throw new Error("Could not read that audio file");
      for (const chunk of chunks) {
        await sendChunk({ ...chunk, filename: chunk.filename || `chunk-${chunk.index}.wav` });
      }
      await drain();
      const transcript = assemble();
      if (!transcript) throw new Error("Nothing was transcribed from that file");
      const note = await api.createNote({
        transcript,
        folderId: folderId && folderId !== "unfiled" ? folderId : null,
      });
      resetIdle();
      onCreated(note);
    } catch (err) {
      setState("idle");
      setError(err.message || "Upload failed");
    }
  }

  const busy = state === "busy";
  const active = state === "recording" || state === "paused";

  return (
    <section className="mx-auto flex w-full max-w-xl flex-col items-center pt-10 text-center">
      <h1 className="font-serif text-3xl tracking-tight">
        {state === "recording" ? "Listening" : state === "paused" ? "Paused" : busy ? "Writing notes" : "Ready when you are"}
      </h1>
      <p className="mt-2 text-sm text-muted">
        {busy
          ? "Transcribing and formatting. Audio is not saved."
          : "Record a lecture, or upload audio you already have."}
      </p>

      <div className="mt-8 font-serif text-4xl tabular-nums tracking-wide">
        {formatElapsed(elapsed)}
      </div>

      <Waveform level={level} active={state === "recording"} />

      <div className="mt-8 flex items-center gap-3">
        {state === "idle" && (
          <button
            type="button"
            onClick={startRecording}
            className="h-16 w-16 rounded-full bg-record text-white shadow-sm transition hover:brightness-95"
            aria-label="Start recording"
          />
        )}
        {state === "recording" && (
          <>
            <button
              type="button"
              onClick={pause}
              className="h-11 rounded-full border border-line bg-white px-5 text-sm"
            >
              Pause
            </button>
            <button
              type="button"
              onClick={stopAndCreate}
              className="h-11 rounded-full bg-ink px-5 text-sm text-paper"
            >
              Stop & create note
            </button>
          </>
        )}
        {state === "paused" && (
          <>
            <button
              type="button"
              onClick={resume}
              className="h-11 rounded-full bg-record px-5 text-sm text-white"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={stopAndCreate}
              className="h-11 rounded-full bg-ink px-5 text-sm text-paper"
            >
              Stop & create note
            </button>
          </>
        )}
        {busy && (
          <div className="h-11 px-5 text-sm text-muted">Working…</div>
        )}
      </div>

      {state === "idle" && (
        <div className="mt-4">
          <button
            type="button"
            className="text-sm text-accent hover:underline"
            onClick={() => inputRef.current?.click()}
          >
            Upload audio instead
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg"
            className="hidden"
            onChange={(e) => onUpload(e.target.files?.[0])}
          />
        </div>
      )}

      {error && <p className="mt-4 text-sm text-record">{error}</p>}

      {active || (busy && live) ? (
        <pre className="mt-8 max-h-56 w-full overflow-auto rounded-xl bg-white/70 p-4 text-left text-sm leading-relaxed whitespace-pre-wrap text-ink">
          {live || "Waiting for the first chunk…"}
        </pre>
      ) : null}
    </section>
  );
}

function Waveform({ level, active }) {
  const bars = 24;
  return (
    <div className="mt-6 flex h-12 items-end gap-1">
      {Array.from({ length: bars }, (_, i) => {
        const dist = Math.abs(i - (bars - 1) / 2) / ((bars - 1) / 2);
        const h = active ? 8 + level * 40 * (1 - dist * 0.7) * (0.6 + (i % 3) * 0.2) : 6;
        return (
          <span
            key={i}
            className="w-1 rounded-full bg-accent/80"
            style={{ height: `${h}px`, opacity: active ? 0.9 : 0.35 }}
          />
        );
      })}
    </div>
  );
}

function formatElapsed(total) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
