# KePSLA.ai

**AI-Powered Recruitment Assessment & Proctoring Platform**

KePSLA.ai is a recruitment assessment platform designed for companies to evaluate candidates through online MCQ examinations, browser-based proctoring, automated monitoring, hiring decisions and performance reports.

The platform provides three roles: Admin, Recruiter and Candidate.

## Features

- Admin and Recruiter authentication with role-based authorization.
- Candidate creation, bulk import and exam assignment.
- MCQ exam creation, question-paper import, publishing and scheduling.
- One-attempt candidate examinations with server-controlled timers and automatic answer saving.
- Webcam, microphone and screen verification.
- Browser-based face, head-pose and mobile-phone detection where supported.
- Timestamped proctoring events and Admin evidence review.
- Candidate results, hiring statuses, private notes and decision history.
- PDF assessment reports.

**Important:** AI detections are advisory evidence for Admin review. They do not automatically reject candidates or submit examinations. Browser monitoring is not equivalent to operating-system screen lockdown. Browser capabilities depend on device, permissions and browser support.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, HTTP-only cookies |
| Proctoring | Browser-based monitoring and TensorFlow.js |
| State management | Redux Toolkit |
| Deployment | AWS-compatible self-hosted architecture |

## Project Structure

```text
KePSLA.ai/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   └── server.js
├── frontend/
│   ├── public/
│   ├── src/
│   └── package.json
├── .env.example
├── package.json
├── package-lock.json
└── README.md
```

The backend uses the root `package.json` for its dependencies. There is no separate backend package manifest.

## Prerequisites

Install the following:

- Node.js 22 LTS
- npm
- MongoDB 7+ or MongoDB Atlas
- Modern web browser

Check your Node.js version:

```bash
node --version
npm --version
```

## Installation

Clone the repository:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd KePSLA.ai
```

Install backend dependencies:

```bash
npm ci
```

Install frontend dependencies:

```bash
npm ci --prefix frontend
```

## Environment Configuration

Copy the environment template:

```bash
cp .env.example backend/.env
```

Open `backend/.env` and configure the values.

**Never commit `backend/.env` or share its contents publicly.** It contains private credentials and environment-specific settings.

### Required environment variables

| Variable | Description |
|---|---|
| `PORT` | Backend server port. Use `5001` locally. |
| `NODE_ENV` | `development` locally or `production` on AWS. |
| `MONGO_URL` | MongoDB connection string. |
| `JWT_SECRET` | Strong, randomly generated JWT signing secret. |
| `ADMIN_NAME` | Initial Admin display name. |
| `ADMIN_EMAIL` | Initial Admin email address. |
| `ADMIN_PASSWORD` | Initial Admin password. |
| `CORS_ORIGINS` | Exact frontend origin or comma-separated frontend origins. |
| `COOKIE_SAMESITE` | Cookie policy: `lax` or `none`, depending on hosting configuration. |

### Admin Account Initialization

During backend startup, the application creates the initial Admin account when no Admin exists, using the configured Admin environment variables.

- Configure the initial Admin credentials before starting the backend.
- Use a strong, unique password.
- Do not expose Admin credentials in frontend code.
- Do not use public registration to create Admin accounts.

## Local Development

### 1. Start MongoDB

Start your local MongoDB service.

Example local connection string:

```text
mongodb://127.0.0.1:27017/ai_proctored_system
```

Alternatively, use an authorized MongoDB Atlas database.

### 2. Configure the backend

In `backend/.env`, configure:

```env
PORT=5001
NODE_ENV=development
MONGO_URL=mongodb://127.0.0.1:27017/ai_proctored_system
```

Also configure the required JWT, Admin, CORS and cookie variables.

### 3. Start the backend

From the project root:

```bash
npm run server
```

### 4. Start the frontend

Open another terminal:

```bash
npm run client
```

Open:

```text
http://localhost:3000
```

The development frontend proxy forwards `/api` requests to the backend running on port `5001`.

Keep the backend and frontend running in separate terminals.

## Production Deployment on AWS

KePSLA.ai can be deployed in the company's own AWS account.

The recommended architecture separates the frontend, backend and database.

### Recommended Architecture

```text
                 Users
                   |
                   v
             HTTPS / Domain
                   |
          +--------+--------+
          |                 |
          v                 v
    React Frontend      Node.js API
    S3 + CloudFront       AWS EC2
          |                 |
          |                 |
          +--------+--------+
                   |
                   v
              MongoDB
        Atlas / Managed MongoDB
```

### 1. Frontend Hosting

Recommended option: AWS S3 + CloudFront.

Build the React application:

```bash
npm ci --prefix frontend
```

Set the backend API URL during the frontend production build:

```bash
REACT_APP_BACKEND_URL=https://api.company.com npm --prefix frontend run build
```

The production files will be generated inside:

```text
frontend/build/
```

Upload the contents of this folder to the company's S3 bucket and configure CloudFront to serve the frontend.

The company must configure its own frontend domain and HTTPS certificate.

**Important:** `REACT_APP_BACKEND_URL` is a frontend build-time setting. Changing the backend `.env` alone does not change the frontend API URL.

Alternatively, CloudFront can route `/api/*` requests to the backend, provided the routing, cookies and caching policies are configured correctly.

### 2. Backend Hosting

Recommended option: AWS EC2 running Node.js.

The company should:

1. Create an EC2 instance using an approved operating system.
2. Install Node.js 22 LTS.
3. Download the KePSLA.ai repository.
4. Install backend dependencies.
5. Configure production environment variables.
6. Connect the backend to the company's MongoDB database.
7. Configure HTTPS through an Application Load Balancer, Nginx or another approved solution.

Install dependencies:

```bash
npm ci
```

Start the backend:

```bash
NODE_ENV=production node backend/server.js
```

For production, use PM2 or systemd to manage the backend process and restart it automatically if it fails.

Example using PM2:

```bash
npm install -g pm2

pm2 start backend/server.js --name kepsla-api

pm2 save
pm2 startup
```

### 3. Database Configuration

The company can use:

- MongoDB Atlas.
- A company-managed MongoDB deployment.

Configure `MONGO_URL` in the backend environment.

Security recommendations:

- Restrict database network access.
- Use a dedicated database user with least-privilege permissions.
- Never expose MongoDB publicly without appropriate access controls.
- Configure encrypted backups.
- Use a separate database for development, testing and production.

### 4. Production Environment Configuration

Example backend configuration:

```env
NODE_ENV=production
PORT=5001
MONGO_URL=YOUR_COMPANY_MONGODB_CONNECTION_STRING
JWT_SECRET=YOUR_STRONG_RANDOM_SECRET
ADMIN_NAME=Company Administrator
ADMIN_EMAIL=admin@company.com
ADMIN_PASSWORD=YOUR_INITIAL_STRONG_PASSWORD
CORS_ORIGINS=https://app.company.com
COOKIE_SAMESITE=lax
```

Replace example values with the company's actual configuration.

Do not copy production secrets into GitHub.

Store sensitive values in AWS Secrets Manager, AWS Systems Manager Parameter Store or the company's approved secret-management service.

### 5. HTTPS, CORS and Cookies

Production must use HTTPS.

Configure:

- The exact frontend origins in `CORS_ORIGINS`.
- Credentialed requests between frontend and backend.
- HTTP-only cookies.
- Secure cookies in production.
- Appropriate CSRF protection.
- A suitable cookie `SameSite` policy.

Use `COOKIE_SAMESITE=lax` where frontend and backend hosting are same-site.

Use `COOKIE_SAMESITE=none` only when cross-site cookie behavior is required, with HTTPS and secure cookies.

Never use wildcard CORS origins with credentialed requests.

### 6. Monitoring and Backups

The company should configure:

- AWS CloudWatch or its central logging platform.
- Backend process monitoring.
- Application error monitoring.
- MongoDB backups.
- Database recovery procedures.
- Disk and database capacity monitoring.
- Log rotation and retention policies.

Proctoring evidence and snapshots may increase database storage usage. Monitor storage growth and consider private object storage such as Amazon S3 if evidence volume requires it.

Do not store permanent production evidence on temporary EC2 instance storage.

## Testing and Validation

Run backend tests:

```bash
npm test
```

For integration tests, configure a separate test database using:

```env
TEST_MONGO_URL=YOUR_SEPARATE_TEST_DATABASE_URL
```

Never use the company's production database for automated tests.

Run backend syntax checks:

```bash
node --check backend/server.js
node --check backend/config/db.js
```

Build the frontend:

```bash
npm --prefix frontend run build
```

## Troubleshooting

### Frontend cannot connect to backend

- Check `REACT_APP_BACKEND_URL`.
- Confirm the backend is running.
- Verify HTTPS and CORS configuration.
- Confirm frontend requests include credentials.
- Check browser developer tools for API errors.

### `react-scripts: command not found`

Install frontend dependencies:

```bash
npm ci --prefix frontend
```

### Backend exits during startup

Verify:

- MongoDB is reachable.
- `MONGO_URL` is correct.
- Required JWT and Admin environment variables exist.
- The backend port is available.

### CSRF validation failed

- Check the frontend origin.
- Verify CORS configuration.
- Ensure browser credentials are enabled.
- Use HTTPS in production.
- Do not disable CSRF protection.

### Not Authorized, no Token

- Verify frontend and backend URLs.
- Check cookie settings.
- Ensure HTTPS is configured correctly.
- Confirm browser cookies are enabled.

### Port already in use

Check the processes:

```bash
lsof -nP -iTCP:3000 -sTCP:LISTEN
lsof -nP -iTCP:5001 -sTCP:LISTEN
```

Stop only the process belonging to the project or configure a different port.

## Security Checklist

Before production release:

- Never commit `.env` files or credentials.
- Use strong JWT secrets and Admin passwords.
- Configure HTTPS.
- Restrict MongoDB network access.
- Use exact CORS origins.
- Keep authentication and CSRF protections enabled.
- Verify Admin, Recruiter and Candidate authorization.
- Protect candidate records and assessment answers.
- Protect private Admin notes and proctoring evidence.
- Configure backups and monitoring.
- Test all workflows using a separate test database.

## Company Handover Checklist

Before going live, the company's technical team should test:

- Admin login and management.
- Recruiter login and candidate management.
- Candidate creation and exam assignment.
- MCQ exam creation and publishing.
- Candidate examination and answer autosave.
- Exam timers and submission.
- Webcam, microphone and screen verification.
- Proctoring events and evidence review.
- Results, hiring decisions and PDF reports.

Also verify the deployment with multiple test candidates and the company's expected browser and device configurations.

## Deployment Responsibility

This repository contains the KePSLA.ai application source code and dependency manifests.

The company is responsible for providing and configuring:

- AWS infrastructure.
- Production database.
- Domain and HTTPS certificates.
- Environment secrets.
- Monitoring and backups.
- Production testing and operational maintenance.

The repository does not include production credentials, company data or a preconfigured production database.

---

**KePSLA.ai — Recruitment Assessment & Proctoring Platform**
