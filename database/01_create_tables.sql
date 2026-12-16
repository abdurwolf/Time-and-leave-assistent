-- SMART TIME & LEAVE ASSISTANT / GROUP 8
-- Sprint 1: foundational PostgreSQL schema
-- Intended for a NEW, EMPTY database. PostgreSQL 14+.
-- Run this file before 02_sample_data.sql and 03_check_results.sql.
-- The SQL creates the core tables from the previously designed ERD.

BEGIN;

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

COMMIT;
