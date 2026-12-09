# Wahl-Website

Eine Website zum Durchführen von Wahlen (z. B. Schülervorsitz), geschrieben in TypeScript.

## Rollen

- **Admin** – erstellt und schließt Wahlen (Titel, Beschreibung, Optionen) und sieht die Ergebnisse.
- **Lehrer** – erstellt Wahl-Codes für offene Wahlen und verteilt sie an Schüler.
- **Schüler** – melden sich mit dem Wahl-Code an und stimmen genau einmal ab (der Code wird entwertet).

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

Alternativ manuell:

```bash
npm install
npm run dev        # baut und startet auf http://localhost:3000
```

Erster Schritt: Account registrieren (Rolle `teacher` oder `admin`).

## API-Überblick

| Methode | Pfad | Rolle | Beschreibung |
|---|---|---|---|
| POST | `/api/auth/register` | – | Account anlegen (`role`: admin/teacher) |
| POST | `/api/auth/login` | – | Anmelden |
| POST | `/api/auth/logout` | – | Abmelden |
| GET | `/api/auth/me` | – | Session-Status |
| GET | `/api/elections` | user | Wahlen auflisten |
| POST | `/api/elections` | admin | Wahl erstellen |
| POST | `/api/elections/:id/close` | admin | Wahl schließen |
| GET | `/api/elections/:id/results` | user | Ergebnisse abrufen |
| POST | `/api/codes` | teacher | Codes für eine Wahl generieren |
| GET | `/api/codes` | user | Codes auflisten |
| POST | `/api/vote/code-login` | code | Mit Code anmelden |
| GET | `/api/vote/ballot` | code | Stimmzettel abrufen |
| POST | `/api/vote` | code | Abstimmen (Code wird entwertet) |

## Kubernetes-Deployment

```bash
kubectl apply -f k8s/namespace.yaml
kubectl -n wahl create secret generic wahl-session-secret --from-literal=secret=$(openssl rand -hex 32)
kubectl apply -f k8s/pvc.yaml -f k8s/service.yaml -f k8s/ingress.yaml -f k8s/deployment.yaml
```

Ingress-Host in `k8s/ingress.yaml` an die eigene Domain anpassen.

## Jenkins-Pipeline

Benötigte Jenkins-Credentials:

- `registry-credentials` (Username/Password) – Zugriff auf die Container-Registry
- `kubeconfig` (Secret-File) – kubeconfig für den Zielcluster
- NodeJS-Tool mit dem Namen `node22`

Die Pipeline baut, testet, pusht das Image als `<registry>/wahl-website:1.0.<BUILD_NUMBER>` und führt `kubectl apply` samt Rollout-Check aus.
