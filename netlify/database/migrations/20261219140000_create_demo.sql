-- SMART TIME & LEAVE ASSISTANT / GROUP 8
-- Sprint 1: foundational PostgreSQL schema
-- Intended for a NEW, EMPTY database. PostgreSQL 14+.
-- Run this file before 02_sample_data.sql and 03_check_results.sql.
-- The SQL creates the core tables from the previously designed ERD.

-- PEOPLE AND LOGIN STRUCTURE -------------------------------------------------
CREATE TABLE departments (
    department_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE
);

CREATE TABLE employees (
    employee_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    department_id BIGINT NOT NULL REFERENCES departments(department_id),
    manager_id BIGINT REFERENCES employees(employee_id) ON DELETE SET NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(200) NOT NULL UNIQUE,
    weekly_capacity_hours NUMERIC(5,2) NOT NULL DEFAULT 40.00
        CHECK (weekly_capacity_hours > 0 AND weekly_capacity_hours <= 168),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT employee_is_not_own_manager CHECK (manager_id IS NULL OR manager_id <> employee_id)
);

CREATE INDEX idx_employees_department ON employees(department_id);
CREATE INDEX idx_employees_manager ON employees(manager_id);

CREATE TABLE user_accounts (
    account_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id BIGINT NOT NULL UNIQUE REFERENCES employees(employee_id) ON DELETE CASCADE,
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE roles (
    role_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    role_name VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE user_roles (
    account_id BIGINT NOT NULL REFERENCES user_accounts(account_id) ON DELETE CASCADE,
    role_id BIGINT NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
    PRIMARY KEY (account_id, role_id)
);

-- PROJECTS AND TASK ASSIGNMENTS ----------------------------------------------
CREATE TABLE projects (
    project_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_manager_id BIGINT NOT NULL REFERENCES employees(employee_id),
    name VARCHAR(180) NOT NULL UNIQUE,
    status VARCHAR(24) NOT NULL DEFAULT 'planned'
        CHECK (status IN ('planned', 'active', 'completed', 'on_hold')),
    start_date DATE,
    end_date DATE,
    CONSTRAINT project_dates_in_order CHECK (
        start_date IS NULL OR end_date IS NULL OR end_date >= start_date
    )
);

CREATE TABLE project_members (
    project_id BIGINT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    employee_id BIGINT NOT NULL REFERENCES employees(employee_id),
    allocated_hours_per_week NUMERIC(5,2) NOT NULL DEFAULT 0
        CHECK (allocated_hours_per_week >= 0 AND allocated_hours_per_week <= 168),
    PRIMARY KEY (project_id, employee_id)
);

CREATE INDEX idx_project_members_employee ON project_members(employee_id);

CREATE TABLE tasks (
    task_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES projects(project_id),
    assigned_employee_id BIGINT,
    title VARCHAR(220) NOT NULL,
    estimated_hours NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (estimated_hours >= 0),
    due_date DATE,
    status VARCHAR(24) NOT NULL DEFAULT 'todo'
        CHECK (status IN ('todo', 'in_progress', 'blocked', 'done')),
    -- Ensures a task is assigned only to a member of its project.
    CONSTRAINT task_assignee_is_project_member
        FOREIGN KEY (project_id, assigned_employee_id)
        REFERENCES project_members(project_id, employee_id),
    -- Supports consistency checks for time entries below.
    CONSTRAINT task_project_pair_unique UNIQUE (task_id, project_id)
);

CREATE INDEX idx_tasks_assignee ON tasks(assigned_employee_id);
CREATE INDEX idx_tasks_project_status ON tasks(project_id, status);

-- WEEKLY TIMESHEETS ---------------------------------------------------------
CREATE TABLE timesheets (
    timesheet_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES employees(employee_id),
    week_start DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'submitted', 'approved', 'rejected')),
    reviewed_by_employee_id BIGINT REFERENCES employees(employee_id),
    submitted_at TIMESTAMPTZ,
    reviewed_at TIMESTAMPTZ,
    UNIQUE (employee_id, week_start),
    CONSTRAINT timesheet_starts_monday CHECK (EXTRACT(ISODOW FROM week_start) = 1),
    CONSTRAINT timesheet_review_consistency CHECK (
        status NOT IN ('approved','rejected') OR
        (reviewed_by_employee_id IS NOT NULL AND reviewed_at IS NOT NULL)
    )
);

CREATE TABLE time_entries (
    entry_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    timesheet_id BIGINT NOT NULL REFERENCES timesheets(timesheet_id) ON DELETE CASCADE,
    project_id BIGINT NOT NULL REFERENCES projects(project_id),
    task_id BIGINT,
    work_date DATE NOT NULL,
    minutes_worked INTEGER NOT NULL CHECK (minutes_worked > 0 AND minutes_worked <= 1440),
    source VARCHAR(24) NOT NULL DEFAULT 'manual'
        CHECK (source IN ('manual', 'suggested')),
    notes TEXT,
    -- A time-entry task must belong to the same project as the entry.
    CONSTRAINT time_entry_task_matches_project
        FOREIGN KEY (task_id, project_id) REFERENCES tasks(task_id, project_id)
);

CREATE INDEX idx_time_entries_timesheet_date ON time_entries(timesheet_id, work_date);
CREATE INDEX idx_time_entries_project ON time_entries(project_id);

-- LEAVE AND COMPANY POLICIES ------------------------------------------------
CREATE TABLE leave_types (
    leave_type_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    is_paid BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE leave_policies (
    policy_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    leave_type_id BIGINT NOT NULL REFERENCES leave_types(leave_type_id),
    department_id BIGINT REFERENCES departments(department_id),
    annual_allowance_days NUMERIC(6,2) NOT NULL CHECK (annual_allowance_days >= 0),
    effective_from DATE NOT NULL,
    effective_to DATE,
    CONSTRAINT policy_dates_in_order CHECK (
        effective_to IS NULL OR effective_to >= effective_from
    )
);

CREATE TABLE leave_entitlements (
    entitlement_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES employees(employee_id),
    leave_type_id BIGINT NOT NULL REFERENCES leave_types(leave_type_id),
    calendar_year INTEGER NOT NULL CHECK (calendar_year >= 2000),
    allocated_days NUMERIC(6,2) NOT NULL CHECK (allocated_days >= 0),
    carryover_days NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (carryover_days >= 0),
    UNIQUE (employee_id, leave_type_id, calendar_year)
);

CREATE TABLE leave_requests (
    leave_request_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES employees(employee_id),
    leave_type_id BIGINT NOT NULL REFERENCES leave_types(leave_type_id),
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    requested_days NUMERIC(6,2) NOT NULL CHECK (requested_days > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    reviewed_by_employee_id BIGINT REFERENCES employees(employee_id),
    reviewed_at TIMESTAMPTZ,
    original_request_text TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT leave_time_window_valid CHECK (ends_at > starts_at),
    CONSTRAINT leave_review_consistency CHECK (
        status NOT IN ('approved','rejected') OR
        (reviewed_by_employee_id IS NOT NULL AND reviewed_at IS NOT NULL)
    )
);

CREATE INDEX idx_leave_requests_employee_status ON leave_requests(employee_id, status);
CREATE INDEX idx_leave_requests_period ON leave_requests(starts_at, ends_at);

CREATE TABLE public_holidays (
    holiday_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    holiday_date DATE NOT NULL,
    name VARCHAR(160) NOT NULL,
    region VARCHAR(120),
    UNIQUE (holiday_date, name)
);

-- GROUP 8 sample data for local development only.
-- DEMO records and leave days are illustrative, NOT actual Surge Global information.
-- No passwords are inserted: user_accounts must be created by the backend with
-- correctly hashed passwords after authentication is implemented.

INSERT INTO departments (name) VALUES
    ('Engineering'), ('People Operations'), ('Leadership')
ON CONFLICT (name) DO NOTHING;

INSERT INTO roles (role_name) VALUES
    ('Employee'), ('Manager'), ('Project Manager'), ('HR Officer'), ('Leadership')
ON CONFLICT (role_name) DO NOTHING;

INSERT INTO leave_types (name, is_paid) VALUES
    ('Annual Leave', TRUE), ('Sick Leave', TRUE)
ON CONFLICT (name) DO NOTHING;

-- Create sample people. Email addresses use the reserved .test domain.
INSERT INTO employees (department_id, full_name, email, weekly_capacity_hours)
SELECT d.department_id, x.full_name, x.email, 40
FROM (VALUES
    ('Engineering', 'Demo Employee', 'employee@example.test'),
    ('Engineering', 'Demo Manager', 'manager@example.test'),
    ('Engineering', 'Demo Project Manager', 'pm@example.test'),
    ('People Operations', 'Demo HR Officer', 'hr@example.test'),
    ('Leadership', 'Demo Executive', 'leader@example.test')
) AS x(department_name, full_name, email)
JOIN departments d ON d.name = x.department_name
ON CONFLICT (email) DO NOTHING;

UPDATE employees e
SET manager_id = m.employee_id
FROM employees m
WHERE e.email = 'employee@example.test' AND m.email = 'manager@example.test';

INSERT INTO projects (project_manager_id, name, status, start_date)
SELECT e.employee_id, 'Demo Internal Portal', 'active', CURRENT_DATE - 10
FROM employees e WHERE e.email = 'pm@example.test'
ON CONFLICT (name) DO NOTHING;

INSERT INTO project_members (project_id, employee_id, allocated_hours_per_week)
SELECT p.project_id, e.employee_id, CASE WHEN e.email = 'employee@example.test' THEN 30 ELSE 10 END
FROM projects p
JOIN employees e ON e.email IN ('employee@example.test', 'manager@example.test')
WHERE p.name = 'Demo Internal Portal'
ON CONFLICT (project_id, employee_id) DO NOTHING;

INSERT INTO tasks (project_id, assigned_employee_id, title, estimated_hours, due_date, status)
SELECT p.project_id, e.employee_id, 'Build dashboard page', 12, CURRENT_DATE + 7, 'in_progress'
FROM projects p CROSS JOIN employees e
WHERE p.name = 'Demo Internal Portal' AND e.email = 'employee@example.test'
AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = p.project_id AND t.title = 'Build dashboard page');

INSERT INTO tasks (project_id, assigned_employee_id, title, estimated_hours, due_date, status)
SELECT p.project_id, e.employee_id, 'Implement leave request form', 8, CURRENT_DATE + 10, 'todo'
FROM projects p CROSS JOIN employees e
WHERE p.name = 'Demo Internal Portal' AND e.email = 'employee@example.test'
AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = p.project_id AND t.title = 'Implement leave request form');

-- This week begins Monday, according to PostgreSQL date_trunc('week', ...).
INSERT INTO timesheets (employee_id, week_start, status)
SELECT e.employee_id, DATE_TRUNC('week', CURRENT_DATE)::date, 'draft'
FROM employees e WHERE e.email = 'employee@example.test'
ON CONFLICT (employee_id, week_start) DO NOTHING;

INSERT INTO time_entries (timesheet_id, project_id, task_id, work_date, minutes_worked, source, notes)
SELECT ts.timesheet_id, p.project_id, t.task_id,
       DATE_TRUNC('week', CURRENT_DATE)::date, 180, 'manual', 'Built initial dashboard components'
FROM timesheets ts
JOIN employees e ON ts.employee_id = e.employee_id
JOIN projects p ON p.name = 'Demo Internal Portal'
JOIN tasks t ON t.project_id = p.project_id AND t.title = 'Build dashboard page'
WHERE e.email = 'employee@example.test'
  AND ts.week_start = DATE_TRUNC('week', CURRENT_DATE)::date
  AND NOT EXISTS (
      SELECT 1 FROM time_entries te
      WHERE te.timesheet_id = ts.timesheet_id
        AND te.task_id = t.task_id
        AND te.work_date = DATE_TRUNC('week', CURRENT_DATE)::date
  );

-- Example policy and entitlement ONLY. Real values must be confirmed by the client.
INSERT INTO leave_policies (leave_type_id, annual_allowance_days, effective_from)
SELECT lt.leave_type_id, 14.00, MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::int, 1, 1)
FROM leave_types lt WHERE lt.name = 'Annual Leave'
  AND NOT EXISTS (
      SELECT 1 FROM leave_policies lp
      WHERE lp.leave_type_id = lt.leave_type_id AND lp.department_id IS NULL
        AND lp.effective_from = MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::int, 1, 1)
  );

INSERT INTO leave_entitlements (employee_id, leave_type_id, calendar_year, allocated_days, carryover_days)
SELECT e.employee_id, lt.leave_type_id, EXTRACT(YEAR FROM CURRENT_DATE)::int, 14.00, 0
FROM employees e CROSS JOIN leave_types lt
WHERE e.email = 'employee@example.test' AND lt.name = 'Annual Leave'
ON CONFLICT (employee_id, leave_type_id, calendar_year) DO NOTHING;

-- Example pending half-day next Friday. Dates use Asia/Colombo for the demo.
-- No leave balance is deducted while status='pending'.
INSERT INTO leave_requests (
    employee_id, leave_type_id, starts_at, ends_at,
    requested_days, status, original_request_text
)
SELECT e.employee_id, lt.leave_type_id,
       (DATE_TRUNC('week', CURRENT_DATE)::date + 11 + TIME '13:00') AT TIME ZONE 'Asia/Colombo',
       (DATE_TRUNC('week', CURRENT_DATE)::date + 11 + TIME '17:00') AT TIME ZONE 'Asia/Colombo',
       0.50, 'pending', 'Please request next Friday afternoon off.'
FROM employees e CROSS JOIN leave_types lt
WHERE e.email = 'employee@example.test' AND lt.name = 'Annual Leave'
  AND NOT EXISTS (
      SELECT 1 FROM leave_requests lr
      WHERE lr.employee_id = e.employee_id AND lr.leave_type_id = lt.leave_type_id
        AND lr.starts_at = (DATE_TRUNC('week', CURRENT_DATE)::date + 11 + TIME '13:00') AT TIME ZONE 'Asia/Colombo'
        AND lr.ends_at = (DATE_TRUNC('week', CURRENT_DATE)::date + 11 + TIME '17:00') AT TIME ZONE 'Asia/Colombo'
  );


-- Group 8 - Smart Time & Leave Assistant
-- Sprint 1: Manager review notes migration

-- Adds a field for manager approval or rejection comments.
-- Safe to run on a database that already has these columns.

ALTER TABLE timesheets
ADD COLUMN IF NOT EXISTS review_comment TEXT;

ALTER TABLE leave_requests
ADD COLUMN IF NOT EXISTS review_comment TEXT;

INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (1, '2026-01-03', 'Duruthu Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (2, '2026-01-15', 'Tamil Thai Pongal Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (3, '2026-02-01', 'Nawam Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (4, '2026-02-04', 'Independence Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (5, '2026-02-15', 'Maha Sivarathri Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (6, '2026-03-02', 'Medin Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (7, '2026-03-21', 'Ramazan Festival Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (8, '2026-04-01', 'Bak Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (9, '2026-04-03', 'Good Friday', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (10, '2026-04-13', 'Day Prior to Sinhala and Tamil New Year', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (11, '2026-04-14', 'Sinhala and Tamil New Year Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (12, '2026-05-01', 'Vesak Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (13, '2026-05-01', 'May Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (14, '2026-05-02', 'Day Following Vesak Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (15, '2026-05-28', 'Hadji Festival Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (16, '2026-05-30', 'Adhi Poson Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (17, '2026-06-29', 'Poson Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (18, '2026-07-29', 'Esala Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (19, '2026-08-26', 'Milad-Un-Nabi', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (20, '2026-08-27', 'Nikini Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (21, '2026-09-26', 'Binara Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (22, '2026-10-25', 'Vap Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (23, '2026-11-08', 'Deepavali Festival Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (24, '2026-11-24', 'Il Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (25, '2026-12-23', 'Unduvap Full Moon Poya Day', 'Sri Lanka');
INSERT INTO public.public_holidays (holiday_id, holiday_date, name, region) OVERRIDING SYSTEM VALUE VALUES (26, '2026-12-25', 'Christmas Day', 'Sri Lanka');
SELECT pg_catalog.setval('public.public_holidays_holiday_id_seq', 26, true);
CREATE TABLE user_sessions (sid varchar NOT NULL PRIMARY KEY, sess json NOT NULL, expire timestamp(6) NOT NULL);
CREATE INDEX idx_user_sessions_expire ON user_sessions(expire);

