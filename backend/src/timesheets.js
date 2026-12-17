import { Router } from 'express';
import { pool } from './db.js';
import { requireAuth } from './authorization.js';

// All endpoints use the authenticated employee ID from the server-side session.
// Never trust an employeeId provided by the browser.
export const timesheetsRouter = Router();
timesheetsRouter.use(requireAuth);

function employeeId(req) {
  const id = Number(req.session.user.employeeId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function mondayDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value || date.getUTCDay() !== 1) return null;
  return date;
}

function dayDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return date;
}

function isInWeek(day, monday) {
  const delta = Math.round((day.getTime() - monday.getTime()) / 86400000);
  return delta >= 0 && delta <= 6;
}

function fail(res, err) {
  console.error('Timesheet API error:', err);
  return res.status(500).json({ message: 'Unable to complete timesheet request.' });
}

// Projects the employee belongs to, and tasks assigned to that employee.
timesheetsRouter.get('/options', async (req, res) => {
  try {
    const id = employeeId(req);
    const [projects, tasks] = await Promise.all([
      pool.query(`SELECT p.project_id::text AS id, p.name
        FROM projects p JOIN project_members pm ON pm.project_id = p.project_id
        WHERE pm.employee_id = $1 AND p.status = 'active' ORDER BY p.name`, [id]),
      pool.query(`SELECT t.task_id::text AS id, t.project_id::text AS "projectId", t.title
        FROM tasks t JOIN project_members pm ON pm.project_id = t.project_id
        WHERE pm.employee_id = $1 AND (t.assigned_employee_id = $1 OR t.assigned_employee_id IS NULL)
          AND t.status <> 'done' ORDER BY t.title`, [id])
    ]);
    res.json({ projects: projects.rows, tasks: tasks.rows });
  } catch (err) { fail(res, err); }
});

// Get one week's timesheet. A new week is not written until the employee logs work.
timesheetsRouter.get('/', async (req, res) => {
  const monday = mondayDate(req.query.week);
  if (!monday) return res.status(400).json({ message: 'week must be a valid Monday in YYYY-MM-DD format.' });
  try {
    const id = employeeId(req);
    const result = await pool.query(`
      SELECT ts.timesheet_id::text AS "timesheetId", ts.status, ts.review_comment AS "reviewComment",
             te.entry_id::text AS "entryId", te.work_date::text AS "workDate",
             te.minutes_worked AS "minutesWorked", te.notes, te.source,
             p.name AS "projectName", t.title AS "taskTitle"
      FROM timesheets ts
      LEFT JOIN time_entries te ON te.timesheet_id = ts.timesheet_id
      LEFT JOIN projects p ON p.project_id = te.project_id
      LEFT JOIN tasks t ON t.task_id = te.task_id
      WHERE ts.employee_id = $1 AND ts.week_start = $2::date
      ORDER BY te.work_date, te.entry_id`, [id, req.query.week]);
    if (result.rowCount === 0) return res.json({ weekStart: req.query.week, status: 'draft', reviewComment: null, entries: [] });
    res.json({
      weekStart: req.query.week,
      status: result.rows[0].status, reviewComment: result.rows[0].reviewComment,
      entries: result.rows.filter(row => row.entryId !== null).map(row => ({
        entryId: row.entryId, workDate: row.workDate,
        minutesWorked: row.minutesWorked, projectName: row.projectName,
        taskTitle: row.taskTitle, notes: row.notes, source: row.source
      }))
    });
  } catch (err) { fail(res, err); }
});

// Add a manual entry only to a draft or rejected timesheet.
timesheetsRouter.post('/entries', async (req, res) => {
  const { week, workDate, projectId, taskId = null, minutesWorked, notes = '' } = req.body ?? {};
  const monday = mondayDate(week);
  const day = dayDate(workDate);
  const pId = Number(projectId);
  const tId = taskId === null || taskId === '' ? null : Number(taskId);
  const mins = Number(minutesWorked);
  if (!monday || !day || !isInWeek(day, monday)
    || !Number.isSafeInteger(pId) || pId < 1
    || (tId !== null && (!Number.isSafeInteger(tId) || tId < 1))
    || !Number.isInteger(mins) || mins < 1 || mins > 1440
    || typeof notes !== 'string' || notes.length > 1000) {
    return res.status(400).json({ message: 'Invalid time entry. Check week, day, project and hours.' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const id = employeeId(req);
    const member = await client.query(`SELECT 1 FROM project_members pm JOIN projects p ON p.project_id = pm.project_id
      WHERE pm.employee_id = $1 AND pm.project_id = $2 AND p.status = 'active'`, [id, pId]);
    if (member.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'You are not assigned to this active project.' });
    }
    if (tId !== null) {
      const task = await client.query(`SELECT 1 FROM tasks WHERE task_id = $1 AND project_id = $2
        AND (assigned_employee_id = $3 OR assigned_employee_id IS NULL) AND status <> 'done'`, [tId, pId, id]);
      if (task.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Task is not available for this project.' });
      }
    }
    await client.query(`INSERT INTO timesheets(employee_id, week_start)
      VALUES($1, $2::date) ON CONFLICT (employee_id, week_start) DO NOTHING`, [id, week]);
    const ts = await client.query(`SELECT timesheet_id, status FROM timesheets
      WHERE employee_id = $1 AND week_start = $2::date FOR UPDATE`, [id, week]);
    if (!['draft', 'rejected'].includes(ts.rows[0].status)) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Only draft or rejected timesheets can be edited.' });
    }
    const total = await client.query(`SELECT COALESCE(SUM(minutes_worked),0)::int AS mins
      FROM time_entries WHERE timesheet_id = $1 AND work_date = $2::date`, [ts.rows[0].timesheet_id, workDate]);
    if (total.rows[0].mins + mins > 1440) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Total logged time cannot exceed 24 hours per day.' });
    }
    await client.query(`INSERT INTO time_entries
      (timesheet_id, project_id, task_id, work_date, minutes_worked, source, notes)
      VALUES($1,$2,$3,$4::date,$5,'manual',$6)`,
      [ts.rows[0].timesheet_id, pId, tId, workDate, mins, notes.trim() || null]);
    await client.query('COMMIT');
    res.status(201).json({ message: 'Manual time entry saved.' });
  } catch (err) {
    await client.query('ROLLBACK');
    fail(res, err);
  } finally { client.release(); }
});

// Delete only an entry belonging to the signed-in employee's editable timesheet.
timesheetsRouter.delete('/entries/:entryId', async (req, res) => {
  const entryId = Number(req.params.entryId);
  if (!Number.isSafeInteger(entryId) || entryId < 1) return res.status(400).json({ message: 'Invalid entry.' });
  try {
    const result = await pool.query(`DELETE FROM time_entries te USING timesheets ts
      WHERE te.timesheet_id = ts.timesheet_id AND te.entry_id = $1
        AND ts.employee_id = $2 AND ts.status IN ('draft', 'rejected') RETURNING te.entry_id`, [entryId, employeeId(req)]);
    if (result.rowCount === 0) return res.status(404).json({ message: 'Editable entry not found.' });
    res.json({ message: 'Time entry deleted.' });
  } catch (err) { fail(res, err); }
});

// Submit saved entries for review. Review and approval API comes in S1-07.
timesheetsRouter.post('/submit', async (req, res) => {
  const { week } = req.body ?? {};
  if (!mondayDate(week)) return res.status(400).json({ message: 'A valid Monday week is required.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ts = await client.query(`SELECT timesheet_id, status FROM timesheets
      WHERE employee_id = $1 AND week_start = $2::date FOR UPDATE`, [employeeId(req), week]);
    if (ts.rowCount === 0 || !['draft', 'rejected'].includes(ts.rows[0].status)) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'No editable timesheet is available to submit.' });
    }
    const count = await client.query(`SELECT COUNT(*)::int AS count FROM time_entries WHERE timesheet_id = $1`, [ts.rows[0].timesheet_id]);
    if (count.rows[0].count < 1) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Add at least one time entry before submitting.' });
    }
    await client.query(`UPDATE timesheets SET status='submitted', submitted_at=NOW(),
      reviewed_at=NULL, reviewed_by_employee_id=NULL WHERE timesheet_id = $1`, [ts.rows[0].timesheet_id]);
    await client.query('COMMIT');
    res.json({ message: 'Timesheet submitted for manager approval.' });
  } catch (err) {
    await client.query('ROLLBACK');
    fail(res, err);
  } finally { client.release(); }
});
