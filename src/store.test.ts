import assert from "node:assert";
import test from "node:test";
import { load, createUser, findUserByUsername, verifyPassword, getDb } from "./store";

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

test("schüler-account mit rollen-check anlegen", () => {
  createUser("schueler1", "s-passwort", "student");
  const user = findUserByUsername("schueler1");
  assert.ok(user, "Schüler wurde erstellt");
  assert.equal(user!.role, "student");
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
  assert.ok(Array.isArray(db.tickets));
  assert.ok(Array.isArray(db.votes));
});
