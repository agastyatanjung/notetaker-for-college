import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Markdown from "react-markdown";
import { api, downloadExport } from "../api.js";

export default function NoteEditor({ noteId, folders, onChanged }) {
  const navigate = useNavigate();
  const [note, setNote] = useState(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [folderId, setFolderId] = useState("");
  const [preview, setPreview] = useState(true);
  const [showTranscript, setShowTranscript] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const saveTimer = useRef(null);
  const snapshot = useRef({ title: "", content: "", folderId: "" });

  useEffect(() => {
    let cancelled = false;
    setNote(null);
    setError("");
    api
      .note(noteId)
      .then((n) => {
        if (cancelled) return;
        setNote(n);
        setTitle(n.title);
        setContent(n.content);
        setFolderId(n.folderId || "");
        snapshot.current = { title: n.title, content: n.content, folderId: n.folderId || "" };
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load note");
      });
    return () => {
      cancelled = true;
      clearTimeout(saveTimer.current);
    };
  }, [noteId]);

  function queueSave(next) {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => persist(next), 700);
  }

  async function persist(next) {
    const payload = {};
    if (next.title !== snapshot.current.title) payload.title = next.title;
    if (next.content !== snapshot.current.content) payload.content = next.content;
    if (next.folderId !== snapshot.current.folderId) {
      payload.folderId = next.folderId || null;
    }
    if (!Object.keys(payload).length) return;
    setStatus("Saving…");
    try {
      const saved = await api.updateNote(noteId, payload);
      snapshot.current = {
        title: saved.title,
        content: saved.content,
        folderId: saved.folderId || "",
      };
      setStatus("Saved");
      onChanged?.();
    } catch (err) {
      setStatus("");
      setError(err.message || "Save failed");
    }
  }

  async function remove() {
    if (!confirm("Delete this note?")) return;
    await api.deleteNote(noteId);
    onChanged?.();
    navigate("/");
  }

  if (error && !note) {
    return <p className="p-10 text-sm text-record">{error}</p>;
  }
  if (!note) {
    return <p className="p-10 text-sm text-muted">Opening note…</p>;
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-6 py-3">
        <button type="button" onClick={() => navigate("/")} className="text-sm text-muted hover:text-ink">
          ← Notes
        </button>
        <input
          value={title}
          onChange={(e) => {
            const v = e.target.value;
            setTitle(v);
            queueSave({ title: v, content, folderId });
          }}
          className="min-w-[12rem] flex-1 bg-transparent font-serif text-xl outline-none"
        />
        <select
          value={folderId}
          onChange={(e) => {
            const v = e.target.value;
            setFolderId(v);
            queueSave({ title, content, folderId: v });
          }}
          className="rounded-md border border-line bg-white px-2 py-1 text-sm"
        >
          <option value="">Unfiled</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <button type="button" className="text-sm text-muted hover:text-ink" onClick={() => setPreview((p) => !p)}>
          {preview ? "Edit" : "Preview"}
        </button>
        <button type="button" className="text-sm text-muted hover:text-ink" onClick={() => downloadExport(noteId, "md", title)}>
          Markdown
        </button>
        <button type="button" className="text-sm text-muted hover:text-ink" onClick={() => downloadExport(noteId, "pdf", title)}>
          PDF
        </button>
        <button type="button" className="text-sm text-record hover:underline" onClick={remove}>
          Delete
        </button>
        <span className="text-xs text-muted">{status}</span>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
        {preview ? (
          <div className="note-preview mx-auto max-w-2xl">
            <Markdown>{content}</Markdown>
          </div>
        ) : (
          <textarea
            value={content}
            onChange={(e) => {
              const v = e.target.value;
              setContent(v);
              queueSave({ title, content: v, folderId });
            }}
            className="mx-auto block h-[min(70vh,40rem)] w-full max-w-2xl resize-y rounded-xl border border-line bg-white p-5 font-mono text-sm leading-relaxed outline-none focus:border-accent"
          />
        )}

        <div className="mx-auto mt-10 max-w-2xl">
          <button
            type="button"
            className="text-sm text-muted hover:text-ink"
            onClick={() => setShowTranscript((s) => !s)}
          >
            {showTranscript ? "Hide transcript" : "Show transcript"}
          </button>
          {showTranscript && (
            <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-white/70 p-4 text-sm leading-relaxed text-muted">
              {note.transcript}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
