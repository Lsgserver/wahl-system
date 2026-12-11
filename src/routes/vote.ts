import { Router, Request, Response } from "express";
import crypto from "crypto";
import { getDb, persist } from "../store";
import { SessionRequest } from "../session-types";

const router = Router();

// Liste der Wahl-IDs, bei denen der Schüler bereits abgestimmt hat.
router.get("/mine", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!sreq.session.userId) {
    res.status(401).json({ error: "Nicht angemeldet" });
    return;
  }
  res.json(getDb().votes.filter((v) => v.userId === sreq.session.userId).map((v) => v.electionId));
});

router.post("/", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!sreq.session.userId) {
    res.status(401).json({ error: "Nicht angemeldet" });
    return;
  }
  if (sreq.session.role !== "student") {
    res.status(403).json({ error: "Nur Schüler dürfen abstimmen" });
    return;
  }
  const { electionId, option } = req.body || {};
  const election = getDb().elections.find((e) => e.id === electionId && e.open);
  if (!election) {
    res.status(404).json({ error: "Offene Wahl nicht gefunden" });
    return;
  }
  if (!election.options.includes(option)) {
    res.status(400).json({ error: "Ungültige Option" });
    return;
  }
  if (getDb().votes.some((v) => v.electionId === electionId && v.userId === sreq.session.userId)) {
    res.status(409).json({ error: "Du hast bei dieser Wahl bereits abgestimmt" });
    return;
  }
  getDb().votes.push({
    id: crypto.randomUUID(),
    electionId: election.id,
    userId: sreq.session.userId!,
    option,
    createdAt: new Date().toISOString(),
  });
  persist();
  res.status(201).json({ ok: true });
});

export default router;
