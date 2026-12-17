import { Router } from 'express';
import { pool } from './db.js';
import { requireRole } from './authorization.js';

// S1-07: manager-only reviews. Ownership comes exclusively from the logged-in
// manager's employee ID and employees.manager_id (never from request input).
export const managerRouter = Router();
managerRouter.use(requireRole('Manager'));

function currentManager(req) {
  const id = Number(req.session?.user?.employeeId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
function validId(raw) {
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
function serverError(res, err) {
  console.error('Manager review API:', err);
  return res.status(500).json({ message: 'Manager review request could not be completed.' });
}
function decisionInput(body) {
  const decision = body?.decision;
  const comment = body?.comment ?? '';
  if (!['approved', 'rejected'].includes(decision) || typeof comment !== 'string' || comment.length > 500 ||
      (decision === 'rejected' && !comment.trim())) return null;
  return { decision, comment: comment.trim() };
}

// All numbers are from the database, not fabricated demonstration counts.
managerRouter.get('/overview', async (req, res) => {
  const managerId = currentManager(req);
  if (!managerId) return res.status(401).json({ message: 'Invalid session.' });
  try {
    const result = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM employees WHERE manager_id=$1) AS "teamMembers",
        (SELECT COUNT(*)::int FROM timesheets ts JOIN employees e ON e.employee_id=ts.employee_id
          WHERE e.manager_id=$1 AND ts.status='submitted') AS "pendingTimesheets",
        (SELECT COUNT(*)::int FROM leave_requests lr JOIN employees e ON e.employee_id=lr.employee_id
          WHERE e.manager_id=$1 AND lr.status='pending') AS "pendingLeave",
        (SELECT COUNT(DISTINCT e.employee_id)::int FROM employees e
          JOIN leave_requests lr ON lr.employee_id=e.employee_id
          WHERE e.manager_id=$1 AND lr.status='approved'
            AND NOW() >= lr.starts_at AND NOW() < lr.ends_at) AS "awayNow"
    `, [managerId]);
    res.json(result.rows[0]);
  } catch (err) { serverError(res, err); }
});

managerRouter.get('/timesheets', async (req, res) => {
  const managerId = currentManager(req);
  if (!managerId) return res.status(401).json({ message: 'Invalid session.' });
  try {
    const result = await pool.query(`
      SELECT ts.timesheet_id::text AS id, e.full_name AS employee,
        TO_CHAR(ts.week_start, 'YYYY-MM-DD') AS "weekStart", ts.status,
        ts.submitted_at AS "submittedAt", ts.review_comment AS "reviewComment",
        COUNT(te.entry_id)::int AS "entryCount",
        COALESCE(SUM(te.minutes_worked),0)::int AS "totalMinutes"
      FROM timesheets ts JOIN employees e ON e.employee_id=ts.employee_id
      LEFT JOIN time_entries te ON te.timesheet_id=ts.timesheet_id
      WHERE e.manager_id=$1
      GROUP BY ts.timesheet_id,e.full_name,ts.week_start,ts.status,ts.submitted_at,ts.review_comment
      ORDER BY ts.submitted_at DESC NULLS LAST, ts.timesheet_id DESC LIMIT 100
    `, [managerId]);
    res.json({ timesheets: result.rows });
  } catch (err) { serverError(res, err); }
});

managerRouter.get('/timesheets/:id', async (req, res) => {
  const id=validId(req.params.id), managerId=currentManager(req);
  if (!id) return res.status(400).json({ message: 'Invalid timesheet ID.' });
  if (!managerId) return res.status(401).json({ message: 'Invalid session.' });
  try {
    const head = await pool.query(`
      SELECT ts.timesheet_id::text AS id, e.full_name AS employee,
        TO_CHAR(ts.week_start,'YYYY-MM-DD') AS "weekStart", ts.status,
        ts.review_comment AS "reviewComment"
      FROM timesheets ts JOIN employees e ON e.employee_id=ts.employee_id
      WHERE ts.timesheet_id=$1 AND e.manager_id=$2`, [id,managerId]);
    if (!head.rowCount) return res.status(404).json({ message: 'Timesheet not found in your team.' });
    const entries = await pool.query(`
      SELECT TO_CHAR(te.work_date,'YYYY-MM-DD') AS "workDate", p.name AS project,
        t.title AS task, te.minutes_worked AS minutes, te.notes, te.source
      FROM time_entries te JOIN projects p ON p.project_id=te.project_id
      LEFT JOIN tasks t ON t.task_id=te.task_id
      WHERE te.timesheet_id=$1 ORDER BY te.work_date,te.entry_id`, [id]);
    res.json({ ...head.rows[0], entries: entries.rows });
  } catch (err) { serverError(res,err); }
});

managerRouter.post('/timesheets/:id/decision', async (req, res) => {
  const id=validId(req.params.id), managerId=currentManager(req);
  const input=decisionInput(req.body);
  if (!id) return res.status(400).json({ message: 'Invalid timesheet ID.' });
  if (!managerId) return res.status(401).json({ message: 'Invalid session.' });
  if (!input) return res.status(400).json({ message: 'Choose approve or reject. Rejection requires a reason (max 500 characters).' });
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const record=await client.query(`SELECT ts.timesheet_id,ts.status FROM timesheets ts
      JOIN employees e ON e.employee_id=ts.employee_id
      WHERE ts.timesheet_id=$1 AND e.manager_id=$2 FOR UPDATE OF ts`, [id,managerId]);
    if (!record.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Timesheet not found in your team.' });
    }
    if (record.rows[0].status !== 'submitted') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Only submitted timesheets can be reviewed.' });
    }
    const count=await client.query('SELECT COUNT(*)::int AS count FROM time_entries WHERE timesheet_id=$1',[id]);
    if (count.rows[0].count < 1) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Cannot review an empty timesheet.' });
    }
    await client.query(`UPDATE timesheets SET status=$2, reviewed_by_employee_id=$3,
      reviewed_at=NOW(), review_comment=$4 WHERE timesheet_id=$1`,
      [id,input.decision,managerId,input.comment || null]);
    await client.query('COMMIT');
    res.json({ message: `Timesheet ${input.decision}.`, status: input.decision });
  } catch(err) { await client.query('ROLLBACK'); serverError(res,err); }
  finally { client.release(); }
});

managerRouter.get('/leaves', async (req, res) => {
  const managerId=currentManager(req);
  if (!managerId) return res.status(401).json({ message: 'Invalid session.' });
  try {
    const result=await pool.query(`
      SELECT lr.leave_request_id::text AS id, e.full_name AS employee,
        lt.name AS "leaveType", lr.requested_days::float8 AS days, lr.status,
        TO_CHAR(lr.starts_at AT TIME ZONE 'Asia/Colombo','YYYY-MM-DD') AS "startDate",
        TO_CHAR(lr.ends_at AT TIME ZONE 'Asia/Colombo','YYYY-MM-DD') AS "endDate",
        lr.original_request_text AS notes,lr.review_comment AS "reviewComment",
        lr.created_at AS "createdAt"
      FROM leave_requests lr JOIN employees e ON e.employee_id=lr.employee_id
      JOIN leave_types lt ON lt.leave_type_id=lr.leave_type_id
      WHERE e.manager_id=$1 ORDER BY lr.created_at DESC,lr.leave_request_id DESC LIMIT 100`, [managerId]);
    res.json({ requests: result.rows });
  } catch(err) { serverError(res,err); }
});

managerRouter.get('/leaves/:id', async (req, res) => {
  const id=validId(req.params.id), managerId=currentManager(req);
  if (!id) return res.status(400).json({ message: 'Invalid leave request ID.' });
  if (!managerId) return res.status(401).json({ message: 'Invalid session.' });
  try {
    const result=await pool.query(`
      SELECT lr.leave_request_id::text AS id, lr.employee_id::text AS "employeeId",
        e.full_name AS employee, lt.name AS "leaveType", lr.requested_days::float8 AS days,
        lr.status, lr.original_request_text AS notes,lr.review_comment AS "reviewComment",
        TO_CHAR(lr.starts_at AT TIME ZONE 'Asia/Colombo','YYYY-MM-DD') AS "startDate",
        TO_CHAR(lr.ends_at AT TIME ZONE 'Asia/Colombo','YYYY-MM-DD') AS "endDate"
      FROM leave_requests lr JOIN employees e ON e.employee_id=lr.employee_id
      JOIN leave_types lt ON lt.leave_type_id=lr.leave_type_id
      WHERE lr.leave_request_id=$1 AND e.manager_id=$2`, [id,managerId]);
    if (!result.rowCount) return res.status(404).json({ message: 'Leave request not found in your team.' });
    res.json(result.rows[0]);
  } catch(err) { serverError(res,err); }
});

managerRouter.post('/leaves/:id/decision', async (req, res) => {
  const id=validId(req.params.id), managerId=currentManager(req);
  const input=decisionInput(req.body);
  if (!id) return res.status(400).json({ message: 'Invalid leave request ID.' });
  if (!managerId) return res.status(401).json({ message: 'Invalid session.' });
  if (!input) return res.status(400).json({ message: 'Choose approve or reject. Rejection requires a reason (max 500 characters).' });
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const lookup=await client.query(`SELECT lr.employee_id FROM leave_requests lr
      JOIN employees e ON e.employee_id=lr.employee_id
      WHERE lr.leave_request_id=$1 AND e.manager_id=$2`, [id,managerId]);
    if (!lookup.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Leave request not found in your team.' });
    }
    const employeeId=lookup.rows[0].employee_id;
    // Lock employee first, as the existing employee leave-submit API does.
    const owner=await client.query('SELECT manager_id FROM employees WHERE employee_id=$1 FOR UPDATE',[employeeId]);
    if (!owner.rowCount || String(owner.rows[0].manager_id)!==String(managerId)) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'This employee is no longer assigned to you.' });
    }
    const r=await client.query(`SELECT lr.*, EXTRACT(YEAR FROM lr.starts_at AT TIME ZONE 'Asia/Colombo')::int AS yr
      FROM leave_requests lr WHERE lr.leave_request_id=$1 FOR UPDATE`,[id]);
    if (r.rows[0].status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Only pending leave requests can be reviewed.' });
    }
    if (input.decision === 'approved') {
      const {leave_type_id,requested_days,starts_at,ends_at,yr}=r.rows[0];
      const b=await client.query(`SELECT
          COALESCE((SELECT allocated_days+carryover_days FROM leave_entitlements
            WHERE employee_id=$1 AND leave_type_id=$2 AND calendar_year=$3),0)::numeric AS total,
          COALESCE((SELECT SUM(requested_days) FROM leave_requests
            WHERE employee_id=$1 AND leave_type_id=$2 AND status='approved'
              AND EXTRACT(YEAR FROM starts_at AT TIME ZONE 'Asia/Colombo')::int=$3),0)::numeric AS used,
          EXISTS(SELECT 1 FROM leave_requests WHERE employee_id=$1 AND leave_request_id<>$4
            AND status='approved' AND starts_at<$6 AND ends_at>$5) AS overlaps`,
          [employeeId,leave_type_id,yr,id,starts_at,ends_at]);
      if (Number(b.rows[0].total)-Number(b.rows[0].used) + 0.000001 < Number(requested_days) || b.rows[0].overlaps) {
        await client.query('ROLLBACK');
        return res.status(409).json({ message: 'Leave entitlement or approved-date overlap has changed. Review before approving.' });
      }
    }
    await client.query(`UPDATE leave_requests SET status=$2,reviewed_by_employee_id=$3,
      reviewed_at=NOW(),review_comment=$4 WHERE leave_request_id=$1`,
      [id,input.decision,managerId,input.comment || null]);
    await client.query('COMMIT');
    res.json({ message:`Leave request ${input.decision}.`,status:input.decision });
  } catch(err) { await client.query('ROLLBACK');serverError(res,err); }
  finally { client.release(); }
});


// S1-08: Read-only availability calendar for the signed-in manager's direct reports.
// No client-supplied employee/manager ID is trusted and only pending/approved
// leave appears. Absence of leave is NOT proof of attendance or availability.
managerRouter.get('/calendar', async (req, res) => {
  const managerId = currentManager(req);
  if (!managerId) return res.status(401).json({ message: 'Invalid session.' });

  const weekStart = req.query.weekStart;
  if (typeof weekStart !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) {
    return res.status(400).json({ message: 'weekStart must be a Monday in YYYY-MM-DD format.' });
  }
  const date = new Date(`${weekStart}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== weekStart ||
      date.getUTCDay() !== 1 || date.getUTCFullYear() < 2020 || date.getUTCFullYear() > 2100) {
    return res.status(400).json({ message: 'Invalid calendar week. Choose a Monday.' });
  }
  const friday = new Date(date);
  friday.setUTCDate(date.getUTCDate() + 4);
  const weekEnd = friday.toISOString().slice(0, 10);

  try {
    // Every employee and leave query is filtered by the manager's session identity.
    const [people, leave, holidays] = await Promise.all([
      pool.query(`
        SELECT employee_id::text AS id, full_name AS name,
          weekly_capacity_hours::float8 AS "weeklyCapacityHours"
        FROM employees
        WHERE manager_id = $1
        ORDER BY full_name, employee_id`, [managerId]),
      pool.query(`
        SELECT lr.leave_request_id::text AS id,
          lr.employee_id::text AS "employeeId",
          lt.name AS "leaveType", lr.status,
          lr.requested_days::float8 AS days,
          TO_CHAR(lr.starts_at AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD') AS "startDate",
          TO_CHAR(lr.ends_at AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD') AS "endDate",
          TO_CHAR(lr.starts_at AT TIME ZONE 'Asia/Colombo', 'HH24:MI') AS "startTime",
          TO_CHAR(lr.ends_at AT TIME ZONE 'Asia/Colombo', 'HH24:MI') AS "endTime"
        FROM leave_requests lr
        JOIN employees e ON e.employee_id = lr.employee_id
        JOIN leave_types lt ON lt.leave_type_id = lr.leave_type_id
        WHERE e.manager_id = $1
          AND lr.status IN ('pending', 'approved')
          AND (lr.starts_at AT TIME ZONE 'Asia/Colombo')::date <= $2::date
          AND (lr.ends_at AT TIME ZONE 'Asia/Colombo')::date >= $3::date
        ORDER BY lr.starts_at, lr.leave_request_id`, [managerId, weekEnd, weekStart]),
      pool.query(`
        SELECT TO_CHAR(holiday_date, 'YYYY-MM-DD') AS date,
          name, region
        FROM public_holidays
        WHERE holiday_date BETWEEN $1::date AND $2::date
        ORDER BY holiday_date, name`, [weekStart, weekEnd])
    ]);

    res.json({
      weekStart,
      weekEnd,
      teamMembers: people.rows,
      leaveRequests: leave.rows,
      recordedHolidays: holidays.rows
    });
  } catch (err) {
    return serverError(res, err);
  }
});
