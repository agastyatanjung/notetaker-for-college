import { Router } from "express";
import { prisma } from "../lib/prisma.js";

export const foldersRouter = Router();

foldersRouter.get("/", async (req, res) => {
  const folders = await prisma.folder.findMany({
    where: { userId: req.userId },
    orderBy: { name: "asc" },
    include: { _count: { select: { notes: true } } },
  });
  res.json(
    folders.map((f) => ({
      id: f.id,
      name: f.name,
      createdAt: f.createdAt,
      noteCount: f._count.notes,
    }))
  );
});

foldersRouter.post("/", async (req, res) => {
  const name = String(req.body?.name || "").trim();
  if (!name) {
    return res.status(400).json({ error: "Folder name is required" });
  }
  const folder = await prisma.folder.create({
    data: { name, userId: req.userId },
  });
  res.status(201).json({ ...folder, noteCount: 0 });
});

foldersRouter.patch("/:id", async (req, res) => {
  const name = String(req.body?.name || "").trim();
  if (!name) {
    return res.status(400).json({ error: "Folder name is required" });
  }
  const existing = await prisma.folder.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) return res.status(404).json({ error: "Folder not found" });
  const folder = await prisma.folder.update({
    where: { id: existing.id },
    data: { name },
  });
  res.json(folder);
});

foldersRouter.delete("/:id", async (req, res) => {
  const existing = await prisma.folder.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) return res.status(404).json({ error: "Folder not found" });
  await prisma.folder.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});
