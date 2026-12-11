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

const codesGone = await call("/api/codes", "POST", { electionId: "x", count: 1 }, "admin");
assert(codesGone.status === 404, "Code-Generierung existiert nicht mehr (404)");

const student = await call("/api/auth/register", "POST", { username: "s" + Date.now(), password: "pw", role: "student" }, "admin");
assert(student.status === 201, "Admin erstellt Schüler-Account");

const badRole = await call("/api/auth/register", "POST", { username: "y" + Date.now(), password: "pw", role: "hacker" }, "admin");
assert(badRole.status === 400, "Ungültige Rolle abgelehnt");

const studentLogin = await call("/api/auth/login", "POST", { username: student.data.username, password: "pw" }, "student");
assert(studentLogin.status === 200 && studentLogin.data.role === "student", "Schüler-Login funktioniert");

const election = await call("/api/elections", "POST", { title: "Schülervorsitz 2025", description: "Test", options: ["Anna", "Ben", "Clara"] }, "admin");
assert(election.status === 201, "Admin erstellt Wahl");

const teacher = await call("/api/auth/register", "POST", { username: "t" + Date.now(), password: "pw", role: "teacher" }, "admin");
await call("/api/auth/login", "POST", { username: teacher.data.username, password: "pw" }, "teacher");

const teacherVote = await call("/api/vote", "POST", { electionId: election.data.id, option: "Anna" }, "teacher");
assert(teacherVote.status === 403, "Lehrer darf nicht abstimmen (403)");

const adminVote = await call("/api/vote", "POST", { electionId: election.data.id, option: "Anna" }, "admin");
assert(adminVote.status === 403, "Admin darf nicht abstimmen (403)");

const anonVote = await call("/api/vote", "POST", { electionId: election.data.id, option: "Anna" });
assert(anonVote.status === 401, "Unangemeldet abstimmen abgelehnt");

const badOption = await call("/api/vote", "POST", { electionId: election.data.id, option: "Niemand" }, "student");
assert(badOption.status === 400, "Ungültige Option abgelehnt");

const vote = await call("/api/vote", "POST", { electionId: election.data.id, option: "Anna" }, "student");
assert(vote.status === 201, "Schüler stimmt ab");

const doubleVote = await call("/api/vote", "POST", { electionId: election.data.id, option: "Ben" }, "student");
assert(doubleVote.status === 409, "Doppelte Stimme abgelehnt (409)");

const mine = await call("/api/vote/mine", "GET", undefined, "student");
assert(mine.status === 200 && mine.data.length === 1 && mine.data[0] === election.data.id, "Abgestimmt-Liste korrekt");

const studentResults = await call(`/api/elections/${election.data.id}/results`, "GET", undefined, "student");
assert(studentResults.status === 403, "Schüler sieht keine Ergebnisse (403)");

const results = await call(`/api/elections/${election.data.id}/results`, "GET", undefined, "teacher");
assert(results.status === 200 && results.data.totalVotes === 1 && results.data.results[0].count === 1, "Ergebnis korrekt (Anna=1)");

const student2 = await call("/api/auth/register", "POST", { username: "s2" + Date.now(), password: "pw", role: "student" }, "admin");
await call("/api/auth/login", "POST", { username: student2.data.username, password: "pw" }, "student2");
await call("/api/vote", "POST", { electionId: election.data.id, option: "Ben" }, "student2");
const results2 = await call(`/api/elections/${election.data.id}/results`, "GET", undefined, "teacher");
assert(results2.data.totalVotes === 2, "Zweite Stimme gezählt (Total=2)");

// ---- Ticketsystem für Vorschläge ----
const ticket = await call("/api/tickets", "POST", { title: "Nächste Wahl: Sporttag", description: "Wir sollten über den Sporttag abstimmen!" }, "student");
assert(ticket.status === 201 && ticket.data.status === "open", "Schüler reicht Vorschlag ein");

const ticketNoTitle = await call("/api/tickets", "POST", { description: "ohne Titel" }, "student");
assert(ticketNoTitle.status === 400, "Vorschlag ohne Titel abgelehnt");

const anonTicket = await call("/api/tickets", "POST", { title: "Anonym" });
assert(anonTicket.status === 401, "Unangemeldet kann keinen Vorschlag einreichen");

const myTickets = await call("/api/tickets", "GET", undefined, "student");
assert(myTickets.status === 200 && myTickets.data.length === 1, "Schüler sieht eigenen Vorschlag");

const student2Tickets = await call("/api/tickets", "GET", undefined, "student2");
assert(student2Tickets.status === 200 && student2Tickets.data.length === 0, "Fremde Vorschläge sind nicht sichtbar");

const allTickets = await call("/api/tickets", "GET", undefined, "admin");
assert(allTickets.status === 200 && allTickets.data.length === 1, "Admin sieht alle Vorschläge");

const teacherPatch = await call(`/api/tickets/${ticket.data.id}`, "PATCH", { status: "done" }, "teacher");
assert(teacherPatch.status === 403, "Lehrer darf Vorschläge nicht bearbeiten (403)");

const patch = await call(`/api/tickets/${ticket.data.id}`, "PATCH", { status: "in-progress", response: "Wir kümmern uns drum!" }, "admin");
assert(patch.status === 200 && patch.data.status === "in-progress" && patch.data.response === "Wir kümmern uns drum!", "Admin setzt Status und Antwort");

const myTickets2 = await call("/api/tickets", "GET", undefined, "student");
assert(myTickets2.data[0].response === "Wir kümmern uns drum!", "Antwort für Schüler sichtbar");

const badStatus = await call(`/api/tickets/${ticket.data.id}`, "PATCH", { status: "kaputt" }, "admin");
assert(badStatus.status === 400, "Ungültiger Status abgelehnt");

const teacherDel = await call(`/api/tickets/${ticket.data.id}`, "DELETE", undefined, "teacher");
assert(teacherDel.status === 403, "Lehrer darf Vorschläge nicht löschen (403)");

const delTicket = await call(`/api/tickets/${ticket.data.id}`, "DELETE", undefined, "admin");
assert(delTicket.status === 200, "Admin löscht Vorschlag");

const delTicket2 = await call(`/api/tickets/${ticket.data.id}`, "DELETE", undefined, "admin");
assert(delTicket2.status === 404, "Löschen nicht existierender Vorschlag → 404");

const closed = await call(`/api/elections/${election.data.id}/close`, "POST", undefined, "admin");
assert(closed.status === 200 && closed.data.open === false, "Admin schließt Wahl");

const voteClosed = await call("/api/vote", "POST", { electionId: election.data.id, option: "Clara" }, "student2");
assert(voteClosed.status === 404, "Abstimmung nach Schließen abgelehnt");

const delElection = await call(`/api/elections/${election.data.id}`, "DELETE", undefined, "admin");
assert(delElection.status === 200, "Admin löscht Wahl");

const studentDelete = await call(`/api/auth/users/${student.data.id}`, "DELETE", undefined, "student");
assert(studentDelete.status === 403, "Schüler darf keine Accounts löschen");

const logout = await call("/api/auth/logout", "POST", undefined, "admin");
assert(logout.status === 200, "Logout");
console.log("SMOKE TEST BESTANDEN");
