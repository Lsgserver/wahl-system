import { Router, Request, Response } from "express";
import crypto from "crypto";
import { getDb, persist } from "../store";
import { SessionRequest } from "../session-types";

const router = Router();

router.post("/code-login", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  const { code } = req.body || {};
  const voteCode = getDb().codes.find(
    (c) => c.code === String(code || "").toUpperCase().trim() && !c.used
  );
  if (!voteCode) {
    res.status(401).json({ error: "Ungültiger oder bereits benutzter Code" });
    return;
  }
  sreq.session.userId = undefined;
  sreq.session.role = undefined;
  sreq.session.codeId = voteCode.id;
  res.json({ electionId: voteCode.electionId });
});

router.get("/ballot", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!sreq.session.codeId) {
    res.status(401).json({ error: "Mit Code anmelden" });
    return;
  }
  const voteCode = getDb().codes.find((c) => c.id === sreq.session.codeId && !c.used);
  if (!voteCode) {
    res.status(401).json({ error: "Code ungültig" });
    return;
  }
  const election = getDb().elections.find((e) => e.id === voteCode.electionId && e.open);
  if (!election) {
    res.status(404).json({ error: "Wahl nicht (mehr) verfügbar" });
    return;
  }
  res.json({ electionId: election.id, title: election.title, description: election.description, options: election.options });
});

router.post("/", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!sreq.session.codeId) {
    res.status(401).json({ error: "Mit Code anmelden" });
    return;
  }
  const voteCode = getDb().codes.find((c) => c.id === sreq.session.codeId && !c.used);
  if (!voteCode) {
    res.status(401).json({ error: "Code ungültig oder benutzt" });
    return;
  }
  const election = getDb().elections.find((e) => e.id === voteCode.electionId && e.open);
  if (!election) {
    res.status(404).json({ error: "Wahl geschlossen" });
    return;
  }
  const { option } = req.body || {};
  if (!election.options.includes(option)) {
    res.status(400).json({ error: "Ungültige Option" });
    return;
  }
  getDb().votes.push({
    id: crypto.randomUUID(),
    electionId: election.id,
    codeId: voteCode.id,
    option,
    createdAt: new Date().toISOString(),
  });
  voteCode.used = true;
  persist();
  sreq.session.codeId = undefined;
  sreq.session.destroy(() => undefined);
  res.status(201).json({ ok: true });
});

export default router;
