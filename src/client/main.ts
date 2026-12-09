import { downloadPdf } from "./pdf";

type Me = { type: "user"; role: "admin" | "teacher" } | { type: "code" } | null;

interface Election {
  id: string;
  title: string;
  description: string;
  options: string[];
  createdBy: string;
  createdAt: string;
  open: boolean;
}

interface VoteCode {
  id: string;
  code: string;
  electionId: string;
  createdBy: string;
  createdAt: string;
  used: boolean;
}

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
    userInfo.innerHTML = `<button class="secondary" onclick="window.__login()">Anmelden</button>`;
    app.innerHTML = "";
    renderPublicChoice();
    return;
  }
  if (m.type === "code") {
    userInfo.innerHTML = `<button class="secondary" onclick="window.__logout()">Stimme abgeben & abmelden</button>`;
    renderBallot();
    return;
  }
  userInfo.innerHTML = `
    <span>Angemeldet: <strong>${m.role === "admin" ? "Admin" : "Lehrer"}</strong></span>
    <button class="secondary" onclick="window.__logout()">Abmelden</button>
  `;
  renderDashboard(m.role);
}

function renderPublicChoice(): void {
  app.innerHTML = `
    <section id="login-section">
      <h2>Anmelden</h2>
      <div id="login-form">
        <label>Benutzername</label><input id="li-user" />
        <label>Passwort</label><input id="li-pass" type="password" />
        <button id="li-btn">Anmelden</button>
      </div>
    </section>
    <section>
      <h2>Mit Wahl-Code abstimmen</h2>
      <p>Du hast von deinem Lehrer einen Code erhalten? Gib ihn hier ein:</p>
      <label>Wahl-Code</label><input id="code-input" placeholder="z. B. AB12CD34" />
      <button id="code-btn">Zur Wahl</button>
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
  document.getElementById("code-btn")!.onclick = async () => {
    try {
      await api("/vote/code-login", "POST", {
        code: (document.getElementById("code-input") as HTMLInputElement).value,
      });
      render();
    } catch (e) {
      show(s, (e as Error).message, "error");
    }
  };
}

async function renderBallot(): Promise<void> {
  try {
    const b = await api<{ title: string; description: string; options: string[] }>("/vote/ballot", "GET");
    app.innerHTML = `
      <section>
        <h2>${esc(b.title)}</h2>
        <p>${esc(b.description)}</p>
        ${b.options
          .map(
            (o, i) =>
              `<label style="display:flex;gap:0.5rem;font-weight:normal;margin:0.4rem 0"><input type="radio" name="opt" value="${esc(o)}" ${i === 0 ? "checked" : ""}/> ${esc(o)}</label>`
          )
          .join("")}
        <button id="vote-btn">Abstimmen</button>
      </section>
    `;
    document.getElementById("vote-btn")!.onclick = async () => {
      const option = (document.querySelector('input[name="opt"]:checked') as HTMLInputElement).value;
      try {
        await api("/vote", "POST", { option });
        app.innerHTML = `<section><h2>Danke für deine Stimme!</h2><p>Dein Code wurde entwertet.</p></section>`;
        userInfo.innerHTML = "";
        setTimeout(render, 1500);
      } catch (e) {
        show(app, (e as Error).message, "error");
      }
    };
  } catch (e) {
    app.innerHTML = `<section><h2>Wahl nicht verfügbar</h2><p class="error">${esc((e as Error).message)}</p></section>`;
  }
}

async function renderDashboard(role: "admin" | "teacher"): Promise<void> {
  const elections = await api<Election[]>("/elections", "GET");
  app.innerHTML = "";
  renderElectionList(app, elections, role);
  if (role === "admin") {
    renderCreateAccount(app);
    renderAdmin(app, elections);
  } else {
    renderTeacher(app, elections);
  }
  renderPasswordChange(app);
  renderResults(app, elections);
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
              ${role === "teacher" ? `<button class="secondary el-pdf">Codes als PDF</button>` : ""}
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
      if (!confirm(`Wahl "${title}" wirklich löschen? Alle zugehörigen Codes und Stimmen werden mitgelöscht.`)) return;
      try {
        await api(`/elections/${id}`, "DELETE");
        render();
      } catch (e) {
        show(sec, (e as Error).message, "error");
      }
    });
    row.querySelector(".el-pdf")?.addEventListener("click", async () => {
      try {
        const all = await api<VoteCode[]>("/codes", "GET");
        const codes = all.filter((c) => c.electionId === id).map((c) => c.code);
        if (codes.length === 0) {
          show(sec, "Für diese Wahl existieren keine Codes", "error");
          return;
        }
        downloadPdf(`wahl-codes-${title.replace(/[^a-zA-Z0-9-]/g, "-")}`, `Wahl-Codes: ${title}`, [
          "Jeder Code gilt für genau eine Stimme.",
          ...codes.map((c, i) => `${i + 1}. ${c}`),
        ]);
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
      <option value="teacher">Lehrer (erstellt Wahl-Codes)</option>
      <option value="admin">Admin (erstellt Wahlen)</option>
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
    const users = await api<{ id: string; username: string; role: string }[]>("/auth/users", "GET");
    table.innerHTML = `
      <tr><th>Benutzername</th><th>Rolle</th><th></th></tr>
      ${users
        .map(
          (u) =>
            `<tr><td>${esc(u.username)}</td><td>${u.role === "admin" ? "Admin" : "Lehrer"}</td>` +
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

function renderTeacher(root: HTMLElement, elections: Election[]): void {
  const open = elections.filter((e) => e.open);
  const sec = document.createElement("section");
  sec.innerHTML = `
    <h2>Wahl-Codes erstellen</h2>
    ${open.length === 0 ? "<p>Derzeit gibt es keine offenen Wahlen. Warte auf den Admin.</p>" : ""}
    <label>Wahl</label>
    <select id="code-el">
      ${open.map((e) => `<option value="${e.id}">${esc(e.title)}</option>`).join("")}
    </select>
    <label>Anzahl Codes</label><input id="code-count" type="number" value="30" min="1" max="200" />
    <button id="create-codes">Codes generieren</button>
    <div class="code-list" id="code-list"></div>
  `;
  root.appendChild(sec);
  sec.querySelector("#create-codes")!.addEventListener("click", async () => {
    try {
      const codes = await api<VoteCode[]>("/codes", "POST", {
        electionId: (sec.querySelector("#code-el") as HTMLSelectElement).value,
        count: Number((sec.querySelector("#code-count") as HTMLInputElement).value),
      });
      const list = sec.querySelector("#code-list")!;
      const elTitle = (sec.querySelector("#code-el") as HTMLSelectElement).selectedOptions[0]?.textContent || "Wahl";
      list.innerHTML = `<p class="ok">${codes.length} Codes erstellt. Bitte an die Schüler verteilen:</p>` +
        codes.map((c) => `<code>${esc(c.code)}</code>`).join(" ") +
        `<br><button id="pdf-btn">Codes als PDF herunterladen</button>`;
      list.querySelector("#pdf-btn")!.addEventListener("click", () => {
        downloadPdf(`wahl-codes-${elTitle.replace(/[^a-zA-Z0-9-]/g, "-")}`, `Wahl-Codes: ${elTitle}`, [
          "Jeder Code gilt für genau eine Stimme.",
          ...codes.map((c, i) => `${i + 1}. ${c.code}`),
        ]);
      });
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

declare global {
  interface Window {
    __login: () => void;
    __logout: () => void;
  }
}

window.__login = () => {
  app.scrollIntoView({ behavior: "smooth" });
};
window.__logout = async () => {
  await api("/auth/logout", "POST");
  render();
};

render();
