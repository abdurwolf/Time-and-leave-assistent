-- Read-only checks: run AFTER 01_create_tables.sql and 02_sample_data.sql.

-- 1. Confirm essential tables were created.
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- 2. List demo staff and their manager.
SELECT e.full_name AS employee, e.email, d.name AS department,
       m.full_name AS manager
FROM employees e
JOIN departments d ON d.department_id = e.department_id
LEFT JOIN employees m ON m.employee_id = e.manager_id
ORDER BY e.employee_id;

-- 3. Summarize the demo timesheet in HOURS (minutes / 60).
SELECT e.full_name, ts.week_start, ts.status,
       COALESCE(SUM(te.minutes_worked), 0) / 60.0 AS total_hours
FROM timesheets ts
JOIN employees e ON e.employee_id = ts.employee_id
LEFT JOIN time_entries te ON te.timesheet_id = ts.timesheet_id
GROUP BY e.full_name, ts.timesheet_id, ts.week_start, ts.status
ORDER BY ts.week_start DESC;

-- 4. View pending leave requests; use the local timezone in the display.
SELECT e.full_name, lt.name AS leave_type, lr.status, lr.requested_days,
       (lr.starts_at AT TIME ZONE 'Asia/Colombo') AS local_start,
       (lr.ends_at AT TIME ZONE 'Asia/Colombo') AS local_end
FROM leave_requests lr
JOIN employees e ON e.employee_id = lr.employee_id
JOIN leave_types lt ON lt.leave_type_id = lr.leave_type_id
WHERE lr.status = 'pending'
ORDER BY lr.starts_at;

-- 5. Example remaining leave balance for requests that START in this calendar year.
-- Demo only: a production app must also handle leave spanning years, holidays,
-- half-day definitions, carryover expiry, overlapping requests, and policy rules.
WITH used_days AS (
    SELECT lr.employee_id, lr.leave_type_id,
           EXTRACT(YEAR FROM lr.starts_at AT TIME ZONE 'Asia/Colombo')::int AS leave_year,
           SUM(lr.requested_days) AS approved_days
    FROM leave_requests lr
    WHERE lr.status = 'approved'
    GROUP BY lr.employee_id, lr.leave_type_id,
             EXTRACT(YEAR FROM lr.starts_at AT TIME ZONE 'Asia/Colombo')::int
)
SELECT e.full_name, lt.name AS leave_type, le.calendar_year,
       le.allocated_days + le.carryover_days AS available_days,
       COALESCE(u.approved_days, 0) AS approved_days,
       le.allocated_days + le.carryover_days - COALESCE(u.approved_days, 0) AS remaining_days
FROM leave_entitlements le
JOIN employees e ON e.employee_id = le.employee_id
JOIN leave_types lt ON lt.leave_type_id = le.leave_type_id
LEFT JOIN used_days u ON u.employee_id = le.employee_id
    AND u.leave_type_id = le.leave_type_id
    AND u.leave_year = le.calendar_year
ORDER BY e.full_name, lt.name;
