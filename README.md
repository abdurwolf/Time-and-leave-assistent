
# Smart Time & Leave Assistant

A web-based employee timesheet and leave management system developed as a project for Surge Global.

## Project Overview

The Smart Time & Leave Assistant helps employees record working hours, request leave, and review their records.

Managers can review submitted timesheets, approve or reject leave requests, and view team availability.

The system is being developed using an Agile sprint-based approach.

## Technology Stack

### Frontend
- React
- JavaScript
- Vite
- CSS

### Backend
- Node.js
- Express.js
- REST API
- Session-based authentication
- Role-based access control

### Database
- PostgreSQL

### Development Tools
- Visual Studio Code
- pgAdmin 4
- Git and GitHub
- Postman

## Sprint 1 — Implemented Features

### Authentication
- Employee and Manager login
- Password verification
- Role-based access control
- Protected API endpoints
- Session management
- Logout functionality

### Employee Features
- Employee dashboard
- Manual timesheet recording
- Weekly timesheet submission
- Timesheet status tracking
- Correction and resubmission of rejected timesheets
- Leave request submission
- Leave balance validation
- Leave request history
- Manager rejection reasons

### Manager Features
- Manager dashboard
- Unified approval inbox
- Timesheet approval and rejection
- Leave approval and rejection
- Manager review comments
- Team availability calendar
- Approved and pending leave visibility

### Database Features
- Employee and role records
- Project and task records
- Weekly timesheets and time entries
- Leave requests and leave entitlements
- Public holiday records
- Approval statuses and review comments

## Project Structure

    Time-and-leave-assistent/
    |
    |-- backend/
    |   |-- src/
    |   |-- package.json
    |   |-- .env.example
    |
    |-- frontend/
    |   |-- src/
    |   |-- public/
    |   |-- package.json
    |
    |-- database/
    |   |-- 01_create_tables.sql
    |   |-- 02_sample_data.sql
    |   |-- 03_check_results.sql
    |   |-- 04_manager_review_notes.sql
    |   |-- 05_public_holidays_seed.sql
    |   |-- README.md
    |
    |-- docs/
    |
    |-- README.md

## Requirements

Before running the application, install:

- Node.js 20 or newer
- npm
- PostgreSQL
- Git

pgAdmin 4 is recommended for database administration.

## Database Setup

Create a PostgreSQL database named:

    smart_time_leave

For a fresh database, execute the SQL scripts in this order:

1. database/01_create_tables.sql
2. database/02_sample_data.sql
3. database/04_manager_review_notes.sql
4. database/05_public_holidays_seed.sql
5. database/03_check_results.sql

The holiday seed script contains an exported snapshot of 2026 public holidays. Do not replay it against a populated database without checking for duplicate records.

Use the database README for more information.

## Backend Setup

Open a terminal in the backend directory.

    cd backend
    npm install

Create a local environment file:

    Copy-Item .env.example .env

Configure the following variables in backend/.env:

    PORT=5000
    NODE_ENV=development
    DB_HOST=localhost
    DB_PORT=5432
    DB_NAME=smart_time_leave
    DB_USER=postgres
    DB_PASSWORD=YOUR_LOCAL_POSTGRES_PASSWORD
    SESSION_SECRET=YOUR_STRONG_RANDOM_SESSION_SECRET

Replace the example values with your own local configuration.

SESSION_SECRET must contain at least 32 characters.

Never commit the .env file to GitHub.

Start the backend:

    npm.cmd start

The API should be available at:

    http://localhost:5000

Health check:

    http://localhost:5000/api/health

## Demo Account Setup

After creating the database and loading the sample records, create demo login accounts from the backend directory:

    node src/seed-demo-users.js

The script generates demo passwords for the Employee and Manager accounts.

Store the generated passwords privately.

The demonstration email addresses are:

- employee@example.test
- manager@example.test

These are fictional accounts for development and testing.

## Frontend Setup

Open a second terminal in the frontend directory.

    cd frontend
    npm install
    npm.cmd run dev

Open the application at:

    http://127.0.0.1:5173/

Keep both the frontend and backend terminals running while using the application.

## Testing Performed

The following workflows have been manually exercised during Sprint 1:

- Valid employee and manager login
- Incorrect password rejection
- Unauthorized Manager API access rejection
- Protected API access after logout
- Manual timesheet creation
- Timesheet submission for approval
- Manager timesheet approval and rejection
- Timesheet correction and resubmission
- Leave request validation
- Leave approval and rejection
- Leave balance updates
- Public holiday and overlapping-date validation
- Team availability calendar display

These are manual development tests, not a complete automated security or regression test suite.

## Sprint 1 Limitations

The following capabilities are not yet fully implemented:

- AI-assisted timesheet suggestions
- Natural-language leave interpretation
- Jira and calendar integrations
- Advanced workload and handover planning
- Complete HR and Leadership functionality
- Production deployment and client-specific policy configuration

These features are planned for later development.

## Data Privacy and Security

- Demo data is fictional.
- Database credentials must remain private.
- Environment files must not be committed.
- Access to sensitive employee records is role-restricted.
- Client-specific leave policies require confirmation.
- The application has not yet been approved for production use.

## Sprint 1 Status

The core Employee-to-Manager workflow is implemented and has passed the manual tests described above.

Final documentation, testing evidence, and release review remain in progress.

## Client

Surge Global

## Academic Module

COMP50074 — Professional Practice and Project Management

## Repository

https://github.com/abdurwolf/Time-and-leave-assistent
