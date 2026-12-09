const BASE = process.env.BASE_URL || "http://localhost:3100";
const jars: Record<string, string> = {};
async function call(path: string, method: string, body?: unknown, jar = "default"): Promise<{ status: number; data: any }> {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", Cookie: jars[jar] || "" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const cookie = res.headers.get("set-cookie");
  if (cookie) jars[jar] = cookie.split(";")[0];
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("FAIL: " + msg);
    process.exit(1);
  }
  console.log("OK: " + msg);
}

const anonRegister = await call("/api/auth/register", "POST", { username: "hacker", password: "pw", role: "admin" });
assert(anonRegister.status === 403, "Öffentliche Registrierung abgelehnt (403)");

const badLogin = await call("/api/auth/login", "POST", { username: "admin", password: "falsch" });
assert(badLogin.status === 401, "Falsches Passwort abgelehnt");

const login = await call("/api/auth/login", "POST", { username: "admin", password: "wahl-admin" }, "admin");
assert(login.status === 200 && login.data.role === "admin", "Standard-Admin-Login funktioniert");

const teacher = await call("/api/auth/register", "POST", { username: "t" + Date.now(), password: "pw", role: "teacher" }, "admin");
assert(teacher.status === 201, "Admin erstellt Lehrer-Account");

const teacherLogin = await call("/api/auth/login", "POST", { username: teacher.data.username, password: "pw" }, "teacher");
assert(teacherLogin.status === 200 && teacherLogin.data.role === "teacher", "Lehrer-Login funktioniert");

const teacherCreate = await call("/api/auth/register", "POST", { username: "x" + Date.now(), password: "pw", role: "teacher" }, "teacher");
assert(teacherCreate.status === 403, "Lehrer darf keine Accounts erstellen (403)");

const forbidden = await call("/api/elections", "POST", { title: "T", options: ["a", "b"] }, "teacher");
assert(forbidden.status === 403, "Lehrer darf keine Wahl erstellen (403)");

const election = await call("/api/elections", "POST", { title: "Schülervorsitz 2025", description: "Test", options: ["Anna", "Ben", "Clara"] }, "admin");
assert(election.status === 201, "Admin erstellt Wahl");

const codes = await call("/api/codes", "POST", { electionId: election.data.id, count: 2 }, "teacher");
assert(codes.status === 201 && codes.data.length === 2, "Lehrer erstellt 2 Codes");
const code = codes.data[0].code;

const noVote = await call("/api/vote", "POST", { option: "Anna" }, "student");
assert(noVote.status === 401, "Unangemeldet abstimmen abgelehnt");

const codeLogin = await call("/api/vote/code-login", "POST", { code }, "student");
assert(codeLogin.status === 200, "Code-Login erfolgreich");

const ballot = await call("/api/vote/ballot", "GET", undefined, "student");
assert(ballot.status === 200 && ballot.data.options.length === 3, "Stimmzettel geladen");

const vote = await call("/api/vote", "POST", { option: "Anna" }, "student");
assert(vote.status === 201, "Stimme abgegeben");

const reuse = await call("/api/vote/code-login", "POST", { code }, "student2");
assert(reuse.status === 401, "Code-Wiederverwendung abgelehnt");

const results = await call(`/api/elections/${election.data.id}/results`, "GET", undefined, "teacher");
assert(results.status === 200 && results.data.totalVotes === 1 && results.data.results[0].count === 1, "Ergebnis korrekt (Anna=1)");

const closed = await call(`/api/elections/${election.data.id}/close`, "POST", undefined, "admin");
assert(closed.status === 200 && closed.data.open === false, "Admin schließt Wahl");

const codesAfterClose = await call("/api/codes", "POST", { electionId: election.data.id, count: 1 }, "teacher");
assert(codesAfterClose.status === 404, "Keine Codes für geschlossene Wahl");

const logout = await call("/api/auth/logout", "POST", undefined, "teacher");
assert(logout.status === 200, "Logout");
console.log("SMOKE TEST BESTANDEN");
