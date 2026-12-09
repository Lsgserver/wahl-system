import fs from "fs";
import path from "path";
import crypto from "crypto";
import { Database, User, Role } from "./types";

function dataDir(): string {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}
function dataFile(): string {
  return path.join(dataDir(), "wahl-data.json");
}

let db: Database;

function ensureSeed(db: Database): Database {
  if (!Array.isArray(db.users)) db.users = [];
  if (!Array.isArray(db.elections)) db.elections = [];
  if (!Array.isArray(db.codes)) db.codes = [];
  if (!Array.isArray(db.votes)) db.votes = [];
  return db;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

export function createUser(username: string, password: string, role: Role): User {
  const salt = crypto.randomBytes(16).toString("hex");
  const user: User = {
    id: crypto.randomUUID(),
    username,
    passwordHash: hashPassword(password, salt),
    salt,
    role,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  persist();
  return user;
}

export function verifyPassword(user: User, password: string): boolean {
  const hash = hashPassword(password, user.salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(user.passwordHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function changePassword(user: User, newPassword: string): void {
  const salt = crypto.randomBytes(16).toString("hex");
  user.salt = salt;
  user.passwordHash = hashPassword(newPassword, salt);
  persist();
}

export function deleteUser(id: string): boolean {
  const idx = db.users.findIndex((u) => u.id === id);
  if (idx === -1) return false;
  db.users.splice(idx, 1);
  persist();
  return true;
}

export function load(): void {
  fs.mkdirSync(dataDir(), { recursive: true });
  if (fs.existsSync(dataFile())) {
    db = ensureSeed(JSON.parse(fs.readFileSync(dataFile(), "utf-8")));
  } else {
    db = ensureSeed({ users: [], elections: [], codes: [], votes: [] });
    persist();
  }
  seedAdmin();
}

// Beim allerersten Start wird ein Standard-Admin-Account angelegt,
// konfigurierbar über ADMIN_USERNAME und ADMIN_PASSWORD.
export function seedAdmin(): void {
  if (db.users.length > 0) return;
  const username = process.env.ADMIN_USERNAME || "admin";
  const password = process.env.ADMIN_PASSWORD || "wahl-admin";
  if (!process.env.ADMIN_PASSWORD) {
    console.warn(
      `HINWEIS: Standard-Admin angelegt (Benutzer: "${username}", Passwort: "wahl-admin"). ` +
        "Bitte ADMIN_USERNAME/ADMIN_PASSWORD setzen und Passwort ändern!"
    );
  }
  createUser(username, password, "admin");
}

export function persist(): void {
  fs.writeFileSync(dataFile(), JSON.stringify(db, null, 2));
}

export function getDb(): Database {
  return db;
}

export function findUserByUsername(username: string): User | undefined {
  return db.users.find((u) => u.username === username);
}

export function generateCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += alphabet[crypto.randomInt(alphabet.length)];
  }
  return code;
}
