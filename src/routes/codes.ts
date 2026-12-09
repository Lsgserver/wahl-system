import { Router, Request, Response } from "express";
import crypto from "crypto";
import { getDb, persist, generateCode } from "../store";
import { SessionRequest } from "../session-types";
import { requireUser, requireRole } from "../session";

const router = Router();

router.post("/", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!requireUser(sreq)) {
    res.status(401).json({ error: "Nicht angemeldet" });
    return;
  }
  if (!requireRole(sreq, "teacher")) {
    res.status(403).json({ error: "Nur Lehrer dürfen Codes erstellen" });
    return;
  }
  const { electionId, count } = req.body || {};
  const election = getDb().elections.find((e) => e.id === electionId && e.open);
  if (!election) {
    res.status(404).json({ error: "Offene Wahl nicht gefunden" });
    return;
  }
  const n = Math.min(Math.max(Number(count) || 1, 1), 200);
  const codes = [];
  for (let i = 0; i < n; i++) {
    const voteCode = {
      id: crypto.randomUUID(),
      code: generateCode(),
      electionId: election.id,
      createdBy: sreq.session.userId!,
      createdAt: new Date().toISOString(),
      used: false,
    };
    getDb().codes.push(voteCode);
    codes.push(voteCode);
  }
  persist();
  res.status(201).json(codes);
});

router.get("/", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!requireUser(sreq)) {
    res.status(401).json({ error: "Nicht angemeldet" });
    return;
  }
  res.json(getDb().codes);
});

export default router;
