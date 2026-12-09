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

const users = await call("/api/auth/users", "GET", undefined, "teacher");
assert(users.status === 403, "Lehrer darf keine Accountliste sehen (403)");

const userList = await call("/api/auth/users", "GET", undefined, "admin");
assert(userList.status === 200 && userList.data.length === 2, "Admin sieht Accountliste");

const selfDelete = await call(`/api/auth/users/${userList.data.find((u: any) => u.username === "admin").id}`, "DELETE", undefined, "admin");
assert(selfDelete.status === 400, "Admin kann sich nicht selbst löschen");

const changeWrongOld = await call("/api/auth/password", "POST", { oldPassword: "falsch", newPassword: "neu12345" }, "teacher");
assert(changeWrongOld.status === 401, "Passwortänderung mit falschem alten Passwort abgelehnt");

const changeShort = await call("/api/auth/password", "POST", { oldPassword: "pw", newPassword: "123" }, "teacher");
assert(changeShort.status === 400, "Zu kurzes neues Passwort abgelehnt");

const changeOk = await call("/api/auth/password", "POST", { oldPassword: "pw", newPassword: "neu12345" }, "teacher");
assert(changeOk.status === 200, "Lehrer ändert sein Passwort");

const reloginOld = await call("/api/auth/login", "POST", { username: teacher.data.username, password: "pw" }, "teacher2");
assert(reloginOld.status === 401, "Login mit altem Passwort abgelehnt");

const reloginNew = await call("/api/auth/login", "POST", { username: teacher.data.username, password: "neu12345" }, "teacher3");
assert(reloginNew.status === 200, "Login mit neuem Passwort erfolgreich");

const deleteTeacher = await call(`/api/auth/users/${teacher.data.id || userList.data.find((u: any) => u.username === teacher.data.username).id}`, "DELETE", undefined, "admin");
assert(deleteTeacher.status === 200, "Admin löscht Lehrer-Account");

const deletedLogin = await call("/api/auth/login", "POST", { username: teacher.data.username, password: "neu12345" });
assert(deletedLogin.status === 401, "Login des gelöschten Accounts abgelehnt");

const teacherDel = await call(`/api/elections/${election.data.id}`, "DELETE", undefined, "teacher");
assert(teacherDel.status === 403, "Lehrer darf keine Wahl löschen (403)");

const delElection = await call(`/api/elections/${election.data.id}`, "DELETE", undefined, "admin");
assert(delElection.status === 200, "Admin löscht Wahl");

const electionList = await call("/api/elections", "GET", undefined, "admin");
assert(!electionList.data.some((e: any) => e.id === election.data.id), "Gelöschte Wahl nicht mehr in der Liste");

const codeList = await call("/api/codes", "GET", undefined, "teacher");
assert(!codeList.data.some((c: any) => c.electionId === election.data.id), "Codes der gelöschten Wahl mitgelöscht");

const delMissing = await call("/api/elections/nicht-vorhanden", "DELETE", undefined, "admin");
assert(delMissing.status === 404, "Löschen unbekannter Wahl → 404");

const logout = await call("/api/auth/logout", "POST", undefined, "admin");
assert(logout.status === 200, "Logout");
console.log("SMOKE TEST BESTANDEN");
