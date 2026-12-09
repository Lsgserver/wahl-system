import assert from "node:assert";
import test from "node:test";
import { load, createUser, findUserByUsername, verifyPassword, generateCode, getDb } from "./store";

process.env.DATA_DIR = "/tmp/wahl-test-data";

test("register und login prüfen Passwort korrekt", () => {
  load();
  createUser("lehrer1", "geheim", "teacher");
  const user = findUserByUsername("lehrer1");
  assert.ok(user, "Benutzer wurde erstellt");
  assert.equal(user!.role, "teacher");
  assert.ok(verifyPassword(user!, "geheim"), "korrektes Passwort wird akzeptiert");
  assert.ok(!verifyPassword(user!, "falsch"), "falsches Passwort wird abgelehnt");
  assert.ok(!user!.passwordHash.includes("geheim"), "Passwort wird nicht im Klartext gespeichert");
});

test("wahl-codes sind 8 Zeichen und einzigartig", () => {
  const codes = new Set(Array.from({ length: 50 }, () => generateCode()));
  assert.equal(codes.size, 50, "Codes sind einzigartig");
  for (const c of codes) {
    assert.match(c, /^[A-Z2-9]{8}$/);
  }
});

test("beim ersten Start wird ein Standard-Admin angelegt", () => {
  process.env.ADMIN_USERNAME = "startadmin";
  process.env.ADMIN_PASSWORD = "startpass";
  process.env.DATA_DIR = "/tmp/wahl-seed-test-" + Date.now();
  load();
  const admin = findUserByUsername("startadmin");
  assert.ok(admin, "Standard-Admin existiert");
  assert.equal(admin!.role, "admin");
  assert.ok(verifyPassword(admin!, "startpass"), "Standard-Passwort funktioniert");
  load();
  assert.equal(getDb().users.length, 1, "kein doppelter Admin bei erneuten Starts");
});

test("datenbank hat validierte collections nach load", () => {
  load();
  const db = getDb();
  assert.ok(Array.isArray(db.users));
  assert.ok(Array.isArray(db.elections));
  assert.ok(Array.isArray(db.codes));
  assert.ok(Array.isArray(db.votes));
});
