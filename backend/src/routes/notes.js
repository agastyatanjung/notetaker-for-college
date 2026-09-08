import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { formatNotes } from "../services/ai.js";
import { noteToPdfBuffer } from "../services/pdf.js";

export const notesRouter = Router();

function serialize(note) {
  return {
    id: note.id,
    title: note.title,
    transcript: note.transcript,
    content: note.content,
    folderId: note.folderId,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
}

notesRouter.get("/", async (req, res) => {
  const folderId = req.query.folderId;
  const where = { userId: req.userId };
  if (folderId === "unfiled") {
    where.folderId = null;
  } else if (typeof folderId === "string" && folderId) {
    where.folderId = folderId;
  }

  const notes = await prisma.note.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      folderId: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  res.json(notes);
});

notesRouter.get("/:id", async (req, res) => {
  const note = await prisma.note.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!note) return res.status(404).json({ error: "Note not found" });
  res.json(serialize(note));
});

notesRouter.post("/", async (req, res) => {
  const transcript = String(req.body?.transcript || "").trim();
  if (!transcript) {
    return res.status(400).json({ error: "Transcript is empty" });
  }

  let folderId = req.body?.folderId || null;
  if (folderId) {
    const folder = await prisma.folder.findFirst({
      where: { id: folderId, userId: req.userId },
    });
    if (!folder) folderId = null;
  }

  let title;
  let content;
  try {
    const formatted = await formatNotes(transcript);
    title = formatted.title;
    content = formatted.content;
  } catch (err) {
    console.error("Note formatting failed:", err);
    return res.status(502).json({ error: "Could not format notes. Try again in a moment." });
  }

  const note = await prisma.note.create({
    data: {
      title,
      transcript,
      content,
      folderId,
      userId: req.userId,
    },
  });
  res.status(201).json(serialize(note));
});

notesRouter.patch("/:id", async (req, res) => {
  const existing = await prisma.note.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) return res.status(404).json({ error: "Note not found" });

  const data = {};
  if (typeof req.body?.title === "string") {
    const title = req.body.title.trim();
    if (!title) return res.status(400).json({ error: "Title cannot be empty" });
    data.title = title;
  }
  if (typeof req.body?.content === "string") {
    data.content = req.body.content;
  }
  if (req.body?.folderId === null) {
    data.folderId = null;
  } else if (typeof req.body?.folderId === "string") {
    const folder = await prisma.folder.findFirst({
      where: { id: req.body.folderId, userId: req.userId },
    });
    if (!folder) return res.status(400).json({ error: "Folder not found" });
    data.folderId = folder.id;
  }

  const note = await prisma.note.update({
    where: { id: existing.id },
    data,
  });
  res.json(serialize(note));
});

notesRouter.delete("/:id", async (req, res) => {
  const existing = await prisma.note.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) return res.status(404).json({ error: "Note not found" });
  await prisma.note.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});

notesRouter.get("/:id/export.md", async (req, res) => {
  const note = await prisma.note.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!note) return res.status(404).json({ error: "Note not found" });
  const filename = `${safeFilename(note.title)}.md`;
  res.setHeader("Content-Type", "text/markdown; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(note.content);
});

notesRouter.get("/:id/export.pdf", async (req, res) => {
  const note = await prisma.note.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!note) return res.status(404).json({ error: "Note not found" });
  try {
    const pdf = await noteToPdfBuffer(note);
    const filename = `${safeFilename(note.title)}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(pdf);
  } catch (err) {
    console.error("PDF export failed:", err);
    res.status(500).json({ error: "Could not export PDF" });
  }
});

function safeFilename(title) {
  const cleaned = (title || "note").replace(/[^\w\s-]+/g, "").trim().slice(0, 60);
  return cleaned || "note";
}
