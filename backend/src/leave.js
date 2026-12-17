import { Router } from 'express';
import { pool } from './db.js';
import { requireAuth } from './authorization.js';

// Sprint 1: employee leave requests, server-side checks and leave history.
// Company-specific policies and manager approval workflows will be added later.
export const leaveRouter = Router();
leaveRouter.use(requireAuth);

const TZ = 'Asia/Colombo';
const DAY_MS = 24 * 60 * 60 * 1000;

function currentSriLankaDate() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function dateToMs(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) return null;
  return ms;
}

function employeeId(req) {
  const id = Number(req.session?.user?.employeeId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function respondError(res, err) {
  console.error('Leave API error:', err);
  return res.status(500).json({ message: 'Unable to complete leave request.' });
}

function yearParam(req) {
  const year = Number(req.query.year ?? new Date().getFullYear());
  return Number.isInteger(year) && year >= 2020 && year <= 2100 ? year : null;
}

async function balanceRows(db, id, year) {
  const result = await db.query(`
    SELECT lt.leave_type_id::text AS id, lt.name, lt.is_paid AS "isPaid",
           COALESCE(le.allocated_days, 0)::float8 + COALESCE(le.carryover_days, 0)::float8 AS "totalDays",
           COALESCE(le.allocated_days, 0)::float8 AS "allocatedDays",
           COALESCE(le.carryover_days, 0)::float8 AS "carryoverDays",
           COALESCE((SELECT SUM(lr.requested_days)::float8 FROM leave_requests lr
              WHERE lr.employee_id = $1 AND lr.leave_type_id = lt.leave_type_id
                AND lr.status = 'approved'
                AND EXTRACT(YEAR FROM lr.starts_at AT TIME ZONE 'Asia/Colombo')::int = $2), 0) AS "approvedDays",
           COALESCE((SELECT SUM(lr.requested_days)::float8 FROM leave_requests lr
              WHERE lr.employee_id = $1 AND lr.leave_type_id = lt.leave_type_id
                AND lr.status = 'pending'
                AND EXTRACT(YEAR FROM lr.starts_at AT TIME ZONE 'Asia/Colombo')::int = $2), 0) AS "pendingDays",
           (le.entitlement_id IS NOT NULL) AS "hasEntitlement"
    FROM leave_types lt
    LEFT JOIN leave_entitlements le ON le.leave_type_id = lt.leave_type_id
      AND le.employee_id = $1 AND le.calendar_year = $2
    ORDER BY lt.name`, [id, year]);
  return result.rows.map(row => ({
    ...row,
    remainingDays: Math.max(0, row.totalDays - row.approvedDays),
    availableToRequest: Math.max(0, row.totalDays - row.approvedDays - row.pendingDays)
  }));
}

// Date and balance validation must run again during actual submission.
async function evaluate(db, id, body) {
  const { leaveTypeId, startDate, endDate, duration } = body || {};
  const typeId = Number(leaveTypeId);
  const start = dateToMs(startDate);
  const end = dateToMs(endDate);
  if (!Number.isSafeInteger(typeId) || typeId <= 0 || start === null || end === null ||
      !['full_day', 'morning', 'afternoon'].includes(duration)) {
    return { code: 400, message: 'Select a valid leave type, dates, and duration.' };
  }
  if (start < dateToMs(currentSriLankaDate())) {
    return { code: 400, message: 'Leave must start today or on a future date.' };
  }
  if (end < start || (end - start) / DAY_MS >= 31) {
    return { code: 400, message: 'Choose a date range of 1 to 31 calendar days.' };
  }
  if (startDate.slice(0, 4) !== endDate.slice(0, 4)) {
    return { code: 400, message: 'For this Sprint 1 demo, submit separate requests for each calendar year.' };
  }
  if (duration !== 'full_day' && start !== end) {
    return { code: 400, message: 'Half-day leave must use a single date.' };
  }
  const year = Number(startDate.slice(0, 4));
  const balances = await balanceRows(db, id, year);
  const balance = balances.find(item => item.id === String(typeId));
  if (!balance) return { code: 400, message: 'Leave type does not exist.' };
  if (!balance.hasEntitlement) {
    return { code: 400, message: 'No leave entitlement is configured for this leave type and year. Contact HR.' };
  }
  const holidays = await db.query(`SELECT TO_CHAR(holiday_date, 'YYYY-MM-DD') AS day
    FROM public_holidays WHERE holiday_date BETWEEN $1::date AND $2::date`, [startDate, endDate]);
  const holidayDays = new Set(holidays.rows.map(r => r.day));
  const workDays = [];
  for (let ms = start; ms <= end; ms += DAY_MS) {
    const day = new Date(ms);
    const iso = day.toISOString().slice(0, 10);
    if (![0, 6].includes(day.getUTCDay()) && !holidayDays.has(iso)) workDays.push(iso);
  }
  if (workDays.length === 0) {
    return { code: 400, message: 'Selected dates contain no working days after weekends and recorded holidays are excluded.' };
  }
  const requestedDays = duration === 'full_day' ? workDays.length : 0.5;
  if (balance.availableToRequest + 0.000001 < requestedDays) {
    return { code: 409, message: `Not enough available ${balance.name.toLowerCase()} days for this request.` };
  }
  const startTime = duration === 'afternoon' ? '13:00:00' : '09:00:00';
  const endTime = duration === 'morning' ? '13:00:00' : '17:00:00';
  const startsAt = new Date(`${startDate}T${startTime}+05:30`).toISOString();
  const endsAt = new Date(`${endDate}T${endTime}+05:30`).toISOString();
  const overlaps = await db.query(`SELECT 1 FROM leave_requests
    WHERE employee_id = $1 AND status IN ('pending', 'approved')
      AND starts_at < $3::timestamptz AND ends_at > $2::timestamptz LIMIT 1`,
  [id, startsAt, endsAt]);
  if (overlaps.rowCount > 0) {
    return { code: 409, message: 'This leave request overlaps with another pending or approved request.' };
  }
  return { ok: true, leaveTypeId: typeId, startDate, endDate, duration,
    startsAt, endsAt, requestedDays, balance,
    checks: {
      entitlement: true,
      workingDays: `${workDays.length} working day(s), excluding weekends and stored public holidays`,
      overlaps: false,
      teamCoverage: 'Requires manager review'
    }
  };
}

leaveRouter.get('/options', async (req, res) => {
  const year = yearParam(req);
  if (!year) return res.status(400).json({ message: 'Invalid year.' });
  try {
    res.json({ year, balances: await balanceRows(pool, employeeId(req), year) });
  } catch (err) { respondError(res, err); }
});

leaveRouter.get('/history', async (req, res) => {
  try {
    const result = await pool.query(`SELECT lr.leave_request_id::text AS id, lt.name AS "leaveType",
      TO_CHAR(lr.starts_at AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD') AS "startDate",
      TO_CHAR(lr.ends_at AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD') AS "endDate",
      lr.requested_days::float8 AS "requestedDays", lr.status,
      lr.original_request_text AS notes, lr.review_comment AS "reviewComment",
      TO_CHAR(lr.created_at AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD HH24:MI') AS "createdAt"
      FROM leave_requests lr JOIN leave_types lt ON lt.leave_type_id = lr.leave_type_id
      WHERE lr.employee_id = $1 ORDER BY lr.created_at DESC, lr.leave_request_id DESC LIMIT 100`,
    [employeeId(req)]);
    res.json({ requests: result.rows });
  } catch (err) { respondError(res, err); }
});

leaveRouter.post('/preview', async (req, res) => {
  try {
    const result = await evaluate(pool, employeeId(req), req.body);
    if (!result.ok) return res.status(result.code).json({ message: result.message });
    res.json({ requestedDays: result.requestedDays, balance: result.balance, checks: result.checks });
  } catch (err) { respondError(res, err); }
});

leaveRouter.post('/requests', async (req, res) => {
  const notes = req.body?.notes ?? '';
  if (typeof notes !== 'string' || notes.length > 1000) {
    return res.status(400).json({ message: 'Notes must be 1000 characters or fewer.' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize requests made by this employee so simultaneous submissions cannot bypass balance checks.
    const employee = await client.query('SELECT employee_id FROM employees WHERE employee_id = $1 FOR UPDATE', [employeeId(req)]);
    if (employee.rowCount !== 1) {
      await client.query('ROLLBACK');
      return res.status(401).json({ message: 'Employee session is invalid.' });
    }
    const result = await evaluate(client, employeeId(req), req.body);
    if (!result.ok) {
      await client.query('ROLLBACK');
      return res.status(result.code).json({ message: result.message });
    }
    const saved = await client.query(`INSERT INTO leave_requests
      (employee_id, leave_type_id, starts_at, ends_at, requested_days, status, original_request_text)
      VALUES($1,$2,$3::timestamptz,$4::timestamptz,$5,'pending',$6)
      RETURNING leave_request_id::text AS id, status`,
    [employeeId(req), result.leaveTypeId, result.startsAt, result.endsAt, result.requestedDays, notes.trim() || null]);
    await client.query('COMMIT');
    res.status(201).json({ message: 'Leave request submitted for manager review.',
      requestId: saved.rows[0].id, status: saved.rows[0].status,
      requestedDays: result.requestedDays });
  } catch (err) {
    await client.query('ROLLBACK');
    respondError(res, err);
  } finally { client.release(); }
});
