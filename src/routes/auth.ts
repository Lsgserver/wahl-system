import { Router, Request, Response } from "express";
import { getDb, findUserByUsername, verifyPassword, createUser, deleteUser, changePassword } from "../store";
import { SessionRequest } from "../session-types";

const router = Router();

// Neue Accounts kann nur ein angemeldeter Admin anlegen.
router.post("/register", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!sreq.session.userId || sreq.session.role !== "admin") {
    res.status(403).json({ error: "Nur angemeldete Admins dürfen Accounts erstellen" });
    return;
  }
  const { username, password, role } = req.body || {};
  if (!username || !password || !role) {
    res.status(400).json({ error: "username, password und role sind erforderlich" });
    return;
  }
  if (role !== "admin" && role !== "teacher") {
    res.status(400).json({ error: "role muss 'admin' oder 'teacher' sein" });
    return;
  }
  if (findUserByUsername(username)) {
    res.status(409).json({ error: "Benutzername existiert bereits" });
    return;
  }
  const user = createUser(username, password, role);
  res.status(201).json({ username: user.username, role: user.role });
});

router.post("/login", (req: Request, res: Response) => {
  const { username, password } = req.body || {};
  const user = username ? findUserByUsername(username) : undefined;
  if (!user || !verifyPassword(user, password || "")) {
    res.status(401).json({ error: "Ungültige Anmeldedaten" });
    return;
  }
  (req as SessionRequest).session.userId = user.id;
  (req as SessionRequest).session.role = user.role;
  (req as SessionRequest).session.codeId = undefined;
  res.json({ username: user.username, role: user.role });
});

router.get("/users", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (sreq.session.role !== "admin") {
    res.status(403).json({ error: "Nur Admins dürfen Accounts einsehen" });
    return;
  }
  res.json(
    getDb().users.map((u) => ({ id: u.id, username: u.username, role: u.role, createdAt: u.createdAt }))
  );
});

router.delete("/users/:id", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (sreq.session.role !== "admin") {
    res.status(403).json({ error: "Nur Admins dürfen Accounts löschen" });
    return;
  }
  if (sreq.session.userId === req.params.id) {
    res.status(400).json({ error: "Man kann den eigenen Account nicht löschen" });
    return;
  }
  const deleted = deleteUser(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: "Account nicht gefunden" });
    return;
  }
  res.json({ ok: true });
});

router.post("/password", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (!sreq.session.userId) {
    res.status(401).json({ error: "Nicht angemeldet" });
    return;
  }
  const { oldPassword, newPassword } = req.body || {};
  const user = getDb().users.find((u) => u.id === sreq.session.userId);
  if (!user || !verifyPassword(user, oldPassword || "")) {
    res.status(401).json({ error: "Aktuelles Passwort ist falsch" });
    return;
  }
  if (!newPassword || String(newPassword).length < 6) {
    res.status(400).json({ error: "Neues Passwort muss mindestens 6 Zeichen haben" });
    return;
  }
  changePassword(user, String(newPassword));
  res.json({ ok: true });
});

router.post("/logout", (req: Request, res: Response) => {
  (req as SessionRequest).session.destroy(() => {
    res.json({ ok: true });
  });
});

router.get("/me", (req: Request, res: Response) => {
  const sreq = req as SessionRequest;
  if (sreq.session.userId) {
    res.json({ type: "user", role: sreq.session.role });
  } else if (sreq.session.codeId) {
    res.json({ type: "code" });
  } else {
    res.status(401).json({ error: "Nicht angemeldet" });
  }
});

export default router;
