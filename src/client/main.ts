type Me = { type: "user"; role: "admin" | "teacher" | "student" } | null;

interface Election {
  id: string;
  title: string;
  description: string;
  options: string[];
  createdBy: string;
  createdAt: string;
  open: boolean;
}

interface Ticket {
  id: string;
  title: string;
  description: string;
  status: "open" | "in-progress" | "done" | "rejected";
  response: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

interface User {
  id: string;
  username: string;
  role: "admin" | "teacher" | "student";
  createdAt: string;
}

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  teacher: "Lehrer",
  student: "Schüler",
};

const STATUS_LABEL: Record<string, string> = {
  open: "Offen",
  "in-progress": "In Bearbeitung",
  done: "Erledigt",
  rejected: "Abgelehnt",
};

const app = document.getElementById("app")!;
const userInfo = document.getElementById("user-info")!;

async function api<T>(path: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || "Fehler");
  }
  return data as T;
}

function esc(s: string): string {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

function show(el: HTMLElement, msg: string, cls: "error" | "ok"): void {
  const p = document.createElement("p");
  p.className = cls;
  p.textContent = msg;
  el.prepend(p);
  setTimeout(() => p.remove(), 5000);
}

async function me(): Promise<Me> {
  try {
    return await api<Me>("/auth/me", "GET");
  } catch {
    return null;
  }
}

async function render(): Promise<void> {
  const m = await me();
  userInfo.innerHTML = "";
  if (!m) {
    app.innerHTML = `
      <section id="login-section">
        <h2>Anmelden</h2>
        <div id="login-form">
          <label>Benutzername</label><input id="li-user" />
          <label>Passwort</label><input id="li-pass" type="password" />
          <button id="li-btn">Anmelden</button>
        </div>
        <p>Accounts werden vom Admin erstellt. Wende dich an deine Lehrkraft.</p>
      </section>
    `;
    const s = document.getElementById("login-section")!;
    document.getElementById("li-btn")!.onclick = async () => {
      try {
        await api("/auth/login", "POST", {
          username: (document.getElementById("li-user") as HTMLInputElement).value,
          password: (document.getElementById("li-pass") as HTMLInputElement).value,
        });
        render();
      } catch (e) {
        show(s, (e as Error).message, "error");
      }
    };
    return;
  }
  const role = m.role!;
  userInfo.innerHTML = `
    <span>Angemeldet: <strong>${ROLE_LABEL[role]}</strong></span>
    <button class="secondary" onclick="window.__logout()">Abmelden</button>
  `;
  app.innerHTML = "";
  const elections = await api<Election[]>("/elections", "GET");
  renderVoting(app, elections, role);
  if (role === "admin") {
    renderCreateAccount(app);
    renderAdmin(app, elections);
  }
  if (role !== "student") {
    renderElectionList(app, elections, role);
    renderResults(app, elections);
  }
  renderTickets(app, role);
  renderPasswordChange(app);
}

function renderVoting(root: HTMLElement, elections: Election[], role: string): void {
  const sec = document.createElement("section");
  sec.innerHTML = `<h2>Abstimmen</h2>`;
  if (role !== "student") {
    sec.innerHTML += `<p>Nur Schülerkonten können abstimmen.</p>`;
    root.appendChild(sec);
    return;
  }
  const open = elections.filter((e) => e.open);
  if (open.length === 0) {
    sec.innerHTML += `<p>Derzeit gibt es keine offenen Wahlen.</p>`;
  }
  root.appendChild(sec);
  api<string[]>("/vote/mine", "GET")
    .then((votedIds) => {
      open.forEach((election) => {
        const voted = votedIds.includes(election.id);
        const card = document.createElement("div");
        card.innerHTML = `
          <h3>${esc(election.title)}</h3>
          <p>${esc(election.description)}</p>
          ${
            voted
              ? `<p class="ok">✓ Du hast bereits abgestimmt.</p>`
              : election.options
                  .map(
                    (o, i) =>
                      `<label style="display:flex;gap:0.5rem;font-weight:normal;margin:0.4rem 0"><input type="radio" name="opt-${esc(election.id)}" value="${esc(o)}" ${i === 0 ? "checked" : ""}/> ${esc(o)}</label>`
                  )
                  .join("") + `<button data-el="${election.id}">Stimme abgeben</button>`
          }
        `;
        sec.appendChild(card);
        const btn = card.querySelector("button");
        btn?.addEventListener("click", async () => {
          const option = (card.querySelector(`input[name="opt-${CSS.escape(election.id)}"]:checked`) as HTMLInputElement).value;
          try {
            await api("/vote", "POST", { electionId: election.id, option });
            show(sec, "Stimme wurde gezählt", "ok");
            render();
          } catch (e) {
            show(sec, (e as Error).message, "error");
          }
        });
      });
    })
    .catch((e) => show(sec, (e as Error).message, "error"));
}

function renderElectionList(root: HTMLElement, elections: Election[], role: "admin" | "teacher"): void {
  const sec = document.createElement("section");
  sec.innerHTML = `
    <h2>Wahlen</h2>
    ${elections.length === 0 ? "<p>Noch keine Wahlen vorhanden.</p>" : `
    <table>
      <tr><th>Titel</th><th>Status</th><th>Aktionen</th></tr>
      ${elections
        .map(
          (e) => `<tr data-id="${e.id}" data-title="${esc(e.title)}">
            <td>${esc(e.title)}</td>
            <td>${e.open ? "Offen" : "Geschlossen"}</td>
            <td class="actions">
              ${role === "admin" ? `<button class="secondary el-close" ${e.open ? "" : "style=\"display:none\""}>Schließen</button>` : ""}
              ${role === "admin" ? `<button class="secondary el-del">Löschen</button>` : ""}
            </td></tr>`
        )
        .join("")}
    </table>`}
  `;
  root.appendChild(sec);
  sec.querySelectorAll<HTMLTableRowElement>("tr[data-id]").forEach((row) => {
    const id = row.dataset.id!;
    const title = row.dataset.title!;
    row.querySelector(".el-close")?.addEventListener("click", async () => {
      try {
        await api(`/elections/${id}/close`, "POST");
        render();
      } catch (e) {
        show(sec, (e as Error).message, "error");
      }
    });
    row.querySelector(".el-del")?.addEventListener("click", async () => {
      if (!confirm(`Wahl "${title}" wirklich löschen? Alle zugehörigen Stimmen werden mitgelöscht.`)) return;
      try {
        await api(`/elections/${id}`, "DELETE");
        render();
      } catch (e) {
        show(sec, (e as Error).message, "error");
      }
    });
  });
}

function renderCreateAccount(root: HTMLElement): void {
  const sec = document.createElement("section");
  sec.innerHTML = `
    <h2>Account-Verwaltung</h2>
    <p>Nur Admins können neue Accounts anlegen oder löschen.</p>
    <label>Benutzername</label><input id="ac-user" />
    <label>Passwort</label><input id="ac-pass" type="password" />
    <label>Rolle</label>
    <select id="ac-role">
      <option value="student">Schüler (stimmt bei Wahlen ab)</option>
      <option value="teacher">Lehrer (sieht Wahlen und Ergebnisse)</option>
      <option value="admin">Admin (verwaltet Wahlen und Accounts)</option>
    </select>
    <button id="ac-btn">Account erstellen</button>
    <h3>Bestehende Accounts</h3>
    <table id="ac-list"></table>
  `;
  root.appendChild(sec);
  sec.querySelector("#ac-btn")!.addEventListener("click", async () => {
    try {
      await api("/auth/register", "POST", {
        username: (sec.querySelector("#ac-user") as HTMLInputElement).value,
        password: (sec.querySelector("#ac-pass") as HTMLInputElement).value,
        role: (sec.querySelector("#ac-role") as HTMLSelectElement).value,
      });
      show(sec, "Account erstellt", "ok");
      (sec.querySelector("#ac-user") as HTMLInputElement).value = "";
      (sec.querySelector("#ac-pass") as HTMLInputElement).value = "";
      renderUserList(sec);
    } catch (e) {
      show(sec, (e as Error).message, "error");
    }
  });
  renderUserList(sec);
}

async function renderUserList(sec: HTMLElement): Promise<void> {
  const table = sec.querySelector<HTMLTableElement>("#ac-list")!;
  try {
    const users = await api<User[]>("/auth/users", "GET");
    table.innerHTML = `
      <tr><th>Benutzername</th><th>Rolle</th><th></th></tr>
      ${users
        .map(
          (u) =>
            `<tr><td>${esc(u.username)}</td><td>${ROLE_LABEL[u.role] || u.role}</td>` +
            `<td><button class="secondary ac-del" data-id="${u.id}" data-name="${esc(u.username)}">Löschen</button></td></tr>`
        )
        .join("")}`;
    table.querySelectorAll<HTMLButtonElement>(".ac-del").forEach((btn) =>
      btn.addEventListener("click", async () => {
        if (!confirm(`Account "${btn.dataset.name}" wirklich löschen?`)) return;
        try {
          await api(`/auth/users/${btn.dataset.id}`, "DELETE");
          renderUserList(sec);
        } catch (e) {
          show(sec, (e as Error).message, "error");
        }
      })
    );
  } catch (e) {
    table.innerHTML = `<tr><td class="error">${esc((e as Error).message)}</td></tr>`;
  }
}

function renderAdmin(root: HTMLElement, elections: Election[]): void {
  const sec = document.createElement("section");
  sec.innerHTML = `
    <h2>Neue Wahl erstellen</h2>
    <label>Titel</label><input id="el-title" placeholder="z. B. Schülervorsitz 2025" />
    <label>Beschreibung</label><textarea id="el-desc" rows="2"></textarea>
    <label>Optionen (mindestens 2)</label>
    <div id="el-options">
      <div class="option-row"><input class="opt" placeholder="Option 1" /></div>
      <div class="option-row"><input class="opt" placeholder="Option 2" /></div>
    </div>
    <button class="secondary" id="add-opt">+ Option</button>
    <button id="create-el">Wahl erstellen</button>
  `;
  root.appendChild(sec);
  sec.querySelector("#add-opt")!.addEventListener("click", () => {
    const div = document.createElement("div");
    div.className = "option-row";
    div.innerHTML = `<input class="opt" placeholder="Weitere Option" />`;
    sec.querySelector("#el-options")!.appendChild(div);
  });
  sec.querySelector("#create-el")!.addEventListener("click", async () => {
    const options = Array.from(sec.querySelectorAll<HTMLInputElement>(".opt"))
      .map((i) => i.value.trim())
      .filter(Boolean);
    try {
      await api("/elections", "POST", {
        title: (sec.querySelector("#el-title") as HTMLInputElement).value,
        description: (sec.querySelector("#el-desc") as HTMLTextAreaElement).value,
        options,
      });
      render();
    } catch (e) {
      show(sec, (e as Error).message, "error");
    }
  });
}

function renderResults(root: HTMLElement, elections: Election[]): void {
  const sec = document.createElement("section");
  sec.innerHTML = `<h2>Ergebnisse</h2>
    ${elections.length === 0 ? "<p>Noch keine Wahlen vorhanden.</p>" : "<ul>" +
      elections.map((e) => `<li><a href="#" class="res-link" data-id="${e.id}">${esc(e.title)}</a> ${e.open ? "" : "(geschlossen)"}</li>`).join("") +
      "</ul><div id='res-detail'></div>"}`;
  root.appendChild(sec);
  sec.querySelectorAll<HTMLAnchorElement>(".res-link").forEach((a) =>
    a.addEventListener("click", async (ev) => {
      ev.preventDefault();
      try {
        const d = await api<{ totalVotes: number; results: { option: string; count: number }[] }>(
          `/elections/${a.dataset.id}/results`,
          "GET"
        );
        const max = Math.max(1, ...d.results.map((r) => r.count));
        sec.querySelector("#res-detail")!.innerHTML = `
          <h3>${esc(elections.find((e) => e.id === a.dataset.id)!.title)} — ${d.totalVotes} Stimmen</h3>
          <table>
            ${d.results
              .map(
                (r) =>
                  `<tr><td style="width:40%">${esc(r.option)}</td><td><span class="bar" style="display:inline-block;width:${(r.count / max) * 60}%">${r.count}</span></td></tr>`
              )
              .join("")}
          </table>`;
      } catch (e) {
        show(sec, (e as Error).message, "error");
      }
    })
  );
}

function renderTickets(root: HTMLElement, role: string): void {
  const sec = document.createElement("section");
  sec.innerHTML = `
    <h2>Vorschläge</h2>
    <p>Hier kannst du Ideen und Vorschläge einreichen (z. B. Themen für die nächste Wahl).</p>
    <label>Titel</label><input id="tk-title" placeholder="z. B. Vorschlag für die nächste Wahl" />
    <label>Beschreibung</label><textarea id="tk-desc" rows="2"></textarea>
    <button id="tk-btn">Vorschlag einreichen</button>
    <h3>${role === "admin" ? "Alle Vorschläge" : "Meine Vorschläge"}</h3>
    <div id="tk-list"></div>
  `;
  root.appendChild(sec);
  sec.querySelector("#tk-btn")!.addEventListener("click", async () => {
    try {
      await api("/tickets", "POST", {
        title: (sec.querySelector("#tk-title") as HTMLInputElement).value,
        description: (sec.querySelector("#tk-desc") as HTMLTextAreaElement).value,
      });
      show(sec, "Vorschlag eingereicht", "ok");
      (sec.querySelector("#tk-title") as HTMLInputElement).value = "";
      (sec.querySelector("#tk-desc") as HTMLTextAreaElement).value = "";
      renderTicketList(sec, role);
    } catch (e) {
      show(sec, (e as Error).message, "error");
    }
  });
  renderTicketList(sec, role);
}

async function renderTicketList(sec: HTMLElement, role: string): Promise<void> {
  const list = sec.querySelector("#tk-list")!;
  try {
    const tickets = await api<Ticket[]>("/tickets", "GET");
    if (tickets.length === 0) {
      list.innerHTML = "<p>Noch keine Vorschläge.</p>";
      return;
    }
    tickets.forEach((t) => {
      const card = document.createElement("div");
      card.className = "ticket";
      card.innerHTML = `
        <h4>${esc(t.title)} <small>(${STATUS_LABEL[t.status] || t.status})</small></h4>
        <p>${esc(t.description)}</p>
        <p><small>Von ${esc(t.createdByName)} am ${new Date(t.createdAt).toLocaleDateString("de-DE")}</small></p>
        ${role === "admin" ? `
          <select class="tk-status">
            ${Object.entries(STATUS_LABEL)
              .map(([v, l]) => `<option value="${v}" ${t.status === v ? "selected" : ""}>${l}</option>`)
              .join("")}
          </select>
          <button class="secondary tk-save">Speichern</button>
          <button class="secondary tk-del">Löschen</button>` : ""}
        ${t.response ? `<p class="ok">Antwort: ${esc(t.response)}</p>` : ""}
        ${role === "admin" ? `<textarea class="tk-response" rows="1" placeholder="Antwort an den Ersteller">${esc(t.response)}</textarea>` : ""}
      `;
      list.appendChild(card);
      card.querySelector(".tk-save")?.addEventListener("click", async () => {
        try {
          await api(`/tickets/${t.id}`, "PATCH", {
            status: (card.querySelector(".tk-status") as HTMLSelectElement).value,
            response: (card.querySelector(".tk-response") as HTMLTextAreaElement).value,
          });
          renderTicketList(sec, role);
        } catch (e) {
          show(sec, (e as Error).message, "error");
        }
      });
      card.querySelector(".tk-del")?.addEventListener("click", async () => {
        if (!confirm(`Vorschlag "${t.title}" wirklich löschen?`)) return;
        try {
          await api(`/tickets/${t.id}`, "DELETE");
          renderTicketList(sec, role);
        } catch (e) {
          show(sec, (e as Error).message, "error");
        }
      });
    });
  } catch (e) {
    list.innerHTML = `<p class="error">${esc((e as Error).message)}</p>`;
  }
}

function renderPasswordChange(root: HTMLElement): void {
  const sec = document.createElement("section");
  sec.innerHTML = `
    <h2>Passwort ändern</h2>
    <label>Aktuelles Passwort</label><input id="pw-old" type="password" />
    <label>Neues Passwort (mindestens 6 Zeichen)</label><input id="pw-new" type="password" />
    <label>Neues Passwort wiederholen</label><input id="pw-new2" type="password" />
    <button id="pw-btn">Passwort ändern</button>
  `;
  root.appendChild(sec);
  sec.querySelector("#pw-btn")!.addEventListener("click", async () => {
    const newPw = (sec.querySelector("#pw-new") as HTMLInputElement).value;
    const newPw2 = (sec.querySelector("#pw-new2") as HTMLInputElement).value;
    if (newPw !== newPw2) {
      show(sec, "Die neuen Passwörter stimmen nicht überein", "error");
      return;
    }
    try {
      await api("/auth/password", "POST", {
        oldPassword: (sec.querySelector("#pw-old") as HTMLInputElement).value,
        newPassword: newPw,
      });
      show(sec, "Passwort geändert", "ok");
      (sec.querySelector("#pw-old") as HTMLInputElement).value = "";
      (sec.querySelector("#pw-new") as HTMLInputElement).value = "";
      (sec.querySelector("#pw-new2") as HTMLInputElement).value = "";
    } catch (e) {
      show(sec, (e as Error).message, "error");
    }
  });
}

declare global {
  interface Window {
    __logout: () => void;
  }
}

window.__logout = async () => {
  await api("/auth/logout", "POST");
  render();
};

render();
