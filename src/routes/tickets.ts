import { Router, Request, Response } from "express";
import crypto from "crypto";
import { getDb, persist } from "../store";
import { VoteStatus } from "../types";
import { SessionRequest } from "../session-types";

const router = Router();

const STATUS_VALUES: VoteStatus[] = ["open", "in-progress", "done", "rejected"];

// Eigene Vorschläge abrufen; Admins sehen alle.
router.get("/", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!sreq.session.userId) {
    res.status(401).json({ error: "Nicht angemeldet" });
    return;
  }
  const all = getDb().tickets;
  const tickets = sreq.session.role === "admin" ? all : all.filter((t) => t.createdBy === sreq.session.userId);
  res.json(tickets);
});

router.post("/", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!sreq.session.userId) {
    res.status(401).json({ error: "Nicht angemeldet" });
    return;
  }
  const { title, description } = req.body || {};
  if (!title || !String(title).trim()) {
    res.status(400).json({ error: "Titel ist erforderlich" });
    return;
  }
  const creator = getDb().users.find((u) => u.id === sreq.session.userId);
  const ticket = {
    id: crypto.randomUUID(),
    title: String(title).trim(),
    description: String(description || "").trim(),
    status: "open" as VoteStatus,
    response: "",
    createdBy: sreq.session.userId!,
    createdByName: creator?.username || "",
    createdAt: new Date().toISOString(),
  };
  getDb().tickets.push(ticket);
  persist();
  res.status(201).json(ticket);
});

// Admin bearbeitet Status/Rückmeldung eines Vorschlags.
router.patch("/:id", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (sreq.session.role !== "admin") {
    res.status(403).json({ error: "Nur Admins dürfen Vorschläge bearbeiten" });
    return;
  }
  const ticket = getDb().tickets.find((t) => t.id === req.params.id);
  if (!ticket) {
    res.status(404).json({ error: "Vorschlag nicht gefunden" });
    return;
  }
  const { status, response } = req.body || {};
  if (status !== undefined) {
    if (!STATUS_VALUES.includes(status)) {
      res.status(400).json({ error: "Ungültiger Status" });
      return;
    }
    ticket.status = status;
  }
  if (response !== undefined) {
    ticket.response = String(response);
  }
  persist();
  res.json(ticket);
});

router.delete("/:id", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (sreq.session.role !== "admin") {
    res.status(403).json({ error: "Nur Admins dürfen Vorschläge löschen" });
    return;
  }
  const db = getDb();
  const idx = db.tickets.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Vorschlag nicht gefunden" });
    return;
  }
  db.tickets.splice(idx, 1);
  persist();
  res.json({ ok: true });
});

export default router;
