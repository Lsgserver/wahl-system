# Wahl-System

Eine Website zum Durchführen von Wahlen (z. B. Schülervorsitz), geschrieben in TypeScript.

## Rollen

- **Admin** – erstellt und schließt Wahlen (Titel, Beschreibung, Optionen), sieht Ergebnisse, verwaltet Accounts und bearbeitet Vorschläge.
- **Lehrer** – sieht Wahlen und Ergebnisse, kann Vorschläge einreichen.
- **Schüler** – stimmt bei offenen Wahlen ab (eine Stimme pro Wahl) und kann Vorschläge einreichen.

## Vorschläge (Ticketsystem)

Jeder angemeldete Account kann Vorschläge einreichen (z. B. Themen für die nächste Wahl). Der Ersteller sieht den Status seiner Vorschläge und Antworten des Admins. Der Admin sieht alle Vorschläge, kann Status setzen (Offen, In Bearbeitung, Erledigt, Abgelehnt), eine Rückmeldung schreiben und Vorschläge löschen.

## Tech Stack

- **Backend:** Node.js + Express + TypeScript (`src/`), Session-Auth via `express-session`
- **Frontend:** TypeScript-Client, gebundelt mit esbuild (`src/client/main.ts` → `public/js/app.js`)
- **Datenspeicher:** JSON-Datei unter `DATA_DIR` (default `./data`), Passwörter mit scrypt gehasht
- **Containerisierung:** Dockerfile (Multi-Stage-Build)
- **Deployment:** Kubernetes-Manifeste in `k8s/` (Namespace, PVC, Deployment, Service, Ingress)
- **CI/CD:** Jenkinsfile (deklarative Pipeline: npm ci → build → test → Docker Build/Push → kubectl apply)

## Lokale Entwicklung

```bash
./run-local.sh      # installiert, baut und startet auf http://localhost:3000
# oder mit anderem Port:
PORT=8080 ./run-local.sh
```

Erster Start: Es wird automatisch ein Standard-Admin angelegt (Standard: `admin` / `wahl-admin`).
Konfigurierbar über die Umgebungsvariablen `ADMIN_USERNAME` und `ADMIN_PASSWORD`, z. B.:

```bash
ADMIN_USERNAME=admin ADMIN_PASSWORD=starkes-passwort ./run-local.sh
```

Neue Accounts (Lehrer/Schüler/Admin) legt der Admin über die Website an – eine öffentliche Registrierung gibt es nicht.

## API-Überblick

| Methode | Pfad | Rolle | Beschreibung |
|---|---|---|---|
| POST | `/api/auth/login` | – | Anmelden |
| POST | `/api/auth/logout` | – | Abmelden |
| GET | `/api/auth/me` | – | Session-Status |
| POST | `/api/auth/register` | admin | Account anlegen (`role`: admin/teacher/student) |
| GET | `/api/auth/users` | admin | Accountliste abrufen |
| DELETE | `/api/auth/users/:id` | admin | Account löschen (nicht den eigenen) |
| POST | `/api/auth/password` | user | Eigenes Passwort ändern |
| GET | `/api/elections` | user | Wahlen auflisten |
| POST | `/api/elections` | admin | Wahl erstellen |
| POST | `/api/elections/:id/close` | admin | Wahl schließen |
| DELETE | `/api/elections/:id` | admin | Wahl löschen (inkl. Stimmen) |
| GET | `/api/elections/:id/results` | teacher/admin | Ergebnisse abrufen |
| GET | `/api/vote/mine` | user | Wahl-IDs, bei denen man abgestimmt hat |
| POST | `/api/vote` | student | Abstimmen (`electionId`, `option`) – eine Stimme pro Wahl |
| GET | `/api/tickets` | user | Eigene Vorschläge (Admin: alle) |
| POST | `/api/tickets` | user | Vorschlag einreichen (`title`, `description`) |
| PATCH | `/api/tickets/:id` | admin | Status und Antwort setzen |
| DELETE | `/api/tickets/:id` | admin | Vorschlag löschen |

## Kubernetes-Deployment

```bash
kubectl apply -f k8s/namespace.yaml
kubectl -n wahl create secret generic wahl-session-secret --from-literal=secret=$(openssl rand -hex 32)
kubectl -n wahl create secret generic wahl-admin-credentials \
  --from-literal=username=<admin-username> --from-literal=password=<starkes-passwort>
kubectl apply -f k8s/pvc.yaml -f k8s/service.yaml -f k8s/ingress.yaml -f k8s/deployment.yaml
```

Ingress-Host in `k8s/ingress.yaml` an die eigene Domain anpassen.

## Jenkins-Pipeline

Benötigte Jenkins-Credentials:

- `registry-credentials` (Username/Password) – Zugriff auf die Container-Registry
- `kubeconfig` (Secret-File) – kubeconfig für den Zielcluster
- NodeJS-Tool mit dem Namen `node22`

Die Pipeline baut, testet, pusht das Image als `<registry>/wahl-website:1.0.<BUILD_NUMBER>` und führt `kubectl apply` samt Rollout-Check aus.
