# Smart Time & Leave Assistant

**Group 8 · Surge Global · COMP50074 Professional Practice and Project Management**

A planned web application for employees to record timesheets and leave requests, and for managers to review them. This repository is the source of truth for the Sprint 1 application code.

> **Status:** Sprint 1 setup in progress. The current starter application is not a completed timesheet or leave-management system.

## Sprint 1 goal

Deliver an end-to-end core workflow: employee sign-in → record and submit hours or leave → manager reviews and approves/rejects → employee sees the outcome. Supporting work includes basic dashboards, project assignments, team availability, security checks, and a demo.

## Technology

- Frontend: React + Vite (JavaScript)
- Backend: Node.js + Express
- Database: PostgreSQL (schema and integration planned in S1-02)
- Version control: Git + GitHub

## Run locally

Requires Node.js, npm, and Git. Use **two terminals** in the project directory:

**Terminal 1 — backend**

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

On Windows PowerShell, replace `cp` with `Copy-Item`, or simply use `Copy-Item .env.example .env`.

**Terminal 2 — frontend**

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The frontend uses Vite's proxy to check the backend's `GET /api/health` endpoint. The Express API runs at `http://localhost:5000`.

## Repository layout

```text
frontend/    React app and UI
backend/     Express API
database/    Database migration/schema work (S1-02)
docs/        Sprint plan and evidence guidance
```

## Sprint 1 feature backlog

See [docs/SPRINT1_BACKLOG.md](docs/SPRINT1_BACKLOG.md). Do not mark tasks complete until implementation and test evidence is available.

## Security and project evidence

- Never commit `.env` files, passwords, access tokens, or real employee records.
- Use fabricated/demo data while client privacy and integrations remain unapproved.
- Capture actual test results, meeting records, and screenshots; do not fabricate evidence.
- This GitHub repository is **currently public**; review visibility and sharing permissions with your group.

**Client requirement decisions still pending:** leave entitlements, approval rules, supported integrations, privacy access, and reports. No real organization data should be used until authorized.
