import { Router, Request, Response } from "express";
import crypto from "crypto";
import { getDb, persist } from "../store";
import { SessionRequest } from "../session-types";
import { requireUser, requireRole } from "../session";

const router = Router();

router.get("/", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!requireUser(sreq)) {
    res.status(401).json({ error: "Nicht angemeldet" });
    return;
  }
  res.json(getDb().elections);
});

router.post("/", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!requireUser(sreq)) {
    res.status(401).json({ error: "Nicht angemeldet" });
    return;
  }
  if (!requireRole(sreq, "admin")) {
    res.status(403).json({ error: "Nur Admins dürfen Wahlen erstellen" });
    return;
  }
  const { title, description, options } = req.body || {};
  if (!title || !Array.isArray(options) || options.length < 2) {
    res.status(400).json({ error: "title und mindestens 2 options sind erforderlich" });
    return;
  }
  const election = {
    id: crypto.randomUUID(),
    title,
    description: description || "",
    options: options.map((o: unknown) => String(o)),
    createdBy: sreq.session.userId!,
    createdAt: new Date().toISOString(),
    open: true,
  };
  getDb().elections.push(election);
  persist();
  res.status(201).json(election);
});

router.get("/:id/results", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!requireUser(sreq)) {
    res.status(401).json({ error: "Nicht angemeldet" });
    return;
  }
  if (sreq.session.role === "student") {
    res.status(403).json({ error: "Ergebnisse sind nur für Lehrer und Admins sichtbar" });
    return;
  }
  const election = getDb().elections.find((e) => e.id === req.params.id);
  if (!election) {
    res.status(404).json({ error: "Wahl nicht gefunden" });
    return;
  }
  const votes = getDb().votes.filter((v) => v.electionId === election.id);
  const results = election.options.map((option) => ({
    option,
    count: votes.filter((v) => v.option === option).length,
  }));
  res.json({ election, totalVotes: votes.length, results });
});

router.delete("/:id", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!requireRole(sreq, "admin")) {
    res.status(403).json({ error: "Nur Admins dürfen Wahlen löschen" });
    return;
  }
  const db = getDb();
  const idx = db.elections.findIndex((e) => e.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Wahl nicht gefunden" });
    return;
  }
  db.elections.splice(idx, 1);
  db.votes = db.votes.filter((v) => v.electionId !== req.params.id);
  persist();
  res.json({ ok: true });
});

router.post("/:id/close", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!requireRole(sreq, "admin")) {
    res.status(403).json({ error: "Nur Admins dürfen Wahlen schließen" });
    return;
  }
  const election = getDb().elections.find((e) => e.id === req.params.id);
  if (!election) {
    res.status(404).json({ error: "Wahl nicht gefunden" });
    return;
  }
  election.open = false;
  persist();
  res.json(election);
});

export default router;
