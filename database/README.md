
# Smart Time & Leave Assistant — Database

## Overview
PostgreSQL database for the Smart Time & Leave Assistant.

Sprint 1 supports:
- Employee and manager accounts
- Role-based authentication
- Projects and tasks
- Weekly timesheets
- Leave requests and entitlements
- Manager approvals and review comments
- Public holidays

## Requirements
- PostgreSQL 14 or newer
- pgAdmin 4 (optional)

## Database Name
smart_time_leave

## Fresh Database Setup

Create an empty PostgreSQL database named
smart_time_leave.

Run the following scripts in this order:

1. 01_create_tables.sql
2. 02_sample_data.sql
3. 04_manager_review_notes.sql
4. 05_public_holidays_seed.sql
5. 03_check_results.sql

Run the setup scripts only against a new database.
The holiday export is not designed to be replayed
against an existing database containing the same rows.

## Public Holidays
05_public_holidays_seed.sql contains 26 exported
holiday records for 2026.

Holiday dates and applicability must be verified
against official calendars and client policy before
production use.

## Demo Data
All employee records are fictional.

Leave entitlements and policies are examples and
must be confirmed with Surge Global.

## Security
Do not commit:
- Database passwords
- .env files
- Actual employee information
- Session secrets

## Sprint 1 Status
Core database functionality has been tested with
timesheet submissions, manager decisions, leave
requests, leave balances, and team availability.
