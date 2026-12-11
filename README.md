# KePSLA.ai

KePSLA.ai is an MCQ recruitment assessment platform with Admin, Recruiter and Candidate workflows, server-controlled exams, autosave, browser-based proctoring, monitoring, hiring decisions and PDF reports.

## Features

- Admin and recruiter authentication with role-based authorization
- Candidate creation, bulk import and exam assignment
- MCQ exam creation, question-paper import, publishing and scheduling
- One-attempt candidate exams with server-controlled timers and autosave
- Webcam, microphone and screen verification
- Browser-based face, head-pose and phone detection where supported
- Timestamped proctoring events and Admin evidence review
- Results, hiring status, private notes, decision history and PDF reports

AI detections are advisory evidence for Admin review. They do not automatically reject or submit an exam. Browser capabilities vary by device and permission settings.

## Project structure

```text
backend/       Express server, routes, controllers, models and services
frontend/      React/Create React App application
backend/.env   Local or production secrets; never commit this file
package.json   Backend/root scripts and dependencies
```

## Prerequisites

- Node.js 22 LTS
- npm
- MongoDB 7+ locally, MongoDB Atlas, or the company-managed MongoDB service
- A modern browser for candidate webcam, microphone and screen-sharing checks

Use Node 22 before installing or starting the project:

```bash
nvm install 22
nvm use 22
node --version
```

## Installation

Run from the repository root:

```bash
npm install
npm install --prefix frontend
```

Backend dependencies are installed by the root `package.json`; there is no separate backend package manifest.

## Environment configuration

```bash
cp .env.example backend/.env
```

Edit `backend/.env` locally. Never commit it or paste its values into tickets, logs or GitHub.

Required variables:

| Variable | Purpose |
| --- | --- |
| `PORT` | Backend HTTP port; use `5001` for local development. |
| `NODE_ENV` | `development` locally and `production` on AWS. |
| `MONGO_URL` | MongoDB connection string for the company’s chosen database. |
| `JWT_SECRET` | Long random signing secret, unique per environment. |
| `ADMIN_NAME` | Display name for the one preconfigured Admin. |
| `ADMIN_EMAIL` | Email for the one preconfigured Admin. |
| `ADMIN_PASSWORD` | Initial Admin password. |
| `CORS_ORIGINS` | Comma-separated exact frontend origins. |
| `COOKIE_SAMESITE` | `lax` for same-site hosting; `none` only for cross-site HTTPS cookies. |

The server creates the single Admin account during startup only when no Admin exists. It refuses legacy-role or multiple-Admin states. Do not create Admin accounts through a public registration flow.

## Local development

Start MongoDB first. The local template uses:

```text
mongodb://127.0.0.1:27017/ai_proctored_system
```

From the repository root, start the backend:

```bash
npm run server
```

In a second terminal, start the frontend:

```bash
npm run client
```

Open `http://localhost:3000`. The React proxy sends `/api` requests to `http://localhost:5001`; keep `PORT=5001` unless you update the frontend proxy as well.

Checks:

```bash
npm test
node --check backend/server.js
node --check backend/config/db.js
npm --prefix frontend run build
```

The integration test requires a separate test database via `TEST_MONGO_URL`. Never point it at company data.

## AWS deployment

Recommended architecture:

1. Build the frontend with `npm --prefix frontend run build`.
2. Serve `frontend/build` through S3 + CloudFront or Nginx.
3. Run `node backend/server.js` on EC2, ECS or another approved Node.js host.
4. Use MongoDB Atlas or the company-managed MongoDB service with restricted network access.
5. Put HTTPS in front using CloudFront/ACM, an Application Load Balancer, or approved Nginx certificates.
6. Store secrets in AWS Secrets Manager, Systems Manager Parameter Store or the company’s approved secret manager.

Production backend commands:

```bash
npm ci
npm ci --prefix frontend
npm --prefix frontend run build
NODE_ENV=production node backend/server.js
```

Use PM2 or systemd for restart management. Example:

```bash
pm2 start backend/server.js --name kepsla-api
pm2 save
pm2 startup
```

Set `CORS_ORIGINS` to exact HTTPS frontend origins. Never use wildcard CORS with credentials. Prefer `COOKIE_SAMESITE=lax` for same-site hosting; use `none` only with HTTPS and secure cookies when sites are cross-origin.

Send logs to CloudWatch or the company’s central logging service, rotate them, and never log passwords, JWTs, candidate credentials or answer keys. Back up MongoDB using the company’s encrypted backup policy. Proctoring is event-based, not continuous recording; review MongoDB growth and use private object storage with authorized access if snapshot volume requires it. Do not rely on ephemeral instance disks for permanent files.

## Troubleshooting

### `react-scripts: command not found`

```bash
npm install --prefix frontend
```

### Backend exits during startup

Confirm MongoDB is reachable, `MONGO_URL` is correct, and the Admin/JWT variables exist in `backend/.env`. Do not test against company data without authorization.

### `CSRF validation failed`

Use an origin listed in `CORS_ORIGINS`, keep browser credentials enabled, use HTTPS in production, and do not disable CSRF middleware.

### `Not Authorized, no Token`

Confirm the frontend uses the intended backend URL, cookies are enabled, and frontend/backend origin and cookie settings match.

### Port already in use

```bash
lsof -nP -iTCP:3000 -sTCP:LISTEN
lsof -nP -iTCP:5001 -sTCP:LISTEN
```

Stop only the process belonging to this project or coordinate a different port configuration.

## Security and delivery checklist

- Never commit `.env`, credentials, database dumps, candidate files, assessment documents, uploads or snapshots.
- Never expose correct answers, private Admin notes, hidden assessment data or plaintext passwords through public APIs.
- Use a separate test database for integration tests.
- Restrict MongoDB network access and configure HTTPS.
- Configure PM2/systemd, persistent logs, backups and monitoring.
- Manually smoke-test Admin, Recruiter and Candidate workflows before release.

The repository contains source code and reproducible dependency manifests only. Runtime data and secrets are intentionally excluded.
