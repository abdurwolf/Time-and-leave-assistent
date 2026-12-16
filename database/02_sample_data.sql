-- GROUP 8 sample data for local development only.
-- DEMO records and leave days are illustrative, NOT actual Surge Global information.
-- No passwords are inserted: user_accounts must be created by the backend with
-- correctly hashed passwords after authentication is implemented.

BEGIN;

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

COMMIT;
