import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { pool } from './db.js';
import { sessionMiddleware } from './session.js';
import { authRouter } from './auth.js';
import { requireRole } from './authorization.js';
import { timesheetsRouter } from './timesheets.js';
import { leaveRouter } from './leave.js';
import { managerRouter } from './manager.js';

export const app = express();
if (process.env.NETLIFY_DB_URL) app.set('trust proxy', 1);

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  credentials: true
}));
app.use(express.json({ limit: '20kb' }));

// Shared session and authentication
app.use(sessionMiddleware);
app.use('/api/auth', authRouter);

// Employee features
app.use('/api/timesheets', timesheetsRouter);
app.use('/api/leave', leaveRouter);

// S1-07 manager-only approvals
app.use('/api/manager', managerRouter);

app.get('/api/health', async (req, res) => {
  if (process.env.DEMO_MODE === 'true') {
    try {
      const result = await pool.query("SELECT to_regclass('public.employees') IS NOT NULL AS employees, to_regclass('public.user_sessions') IS NOT NULL AS sessions");
      return res.json({ status: 'ok', database: true, ...result.rows[0], netlifyDatabase: Boolean(process.env.NETLIFY_DB_URL) });
    } catch (error) {
      return res.status(503).json({ status: 'degraded', database: false, code: error.code || 'DB_ERROR', netlifyDatabase: Boolean(process.env.NETLIFY_DB_URL) });
    }
  }
  res.json({ status: 'ok', service: 'smart-time-leave-backend', stage: 'sprint-1-manager-approvals', demo: false });
});

// Development-only database health check. Remove or protect before client deployment.
if (!process.env.NETLIFY_DB_URL && process.env.NODE_ENV !== 'production') app.get('/api/database-status', async (req, res) => {
  try {
    const result = await pool.query('SELECT COUNT(*)::int AS total FROM employees');
    res.json({ connected: true, database: 'smart_time_leave', employees: result.rows[0].total });
  } catch (error) {
    console.error('Database error:', error.message);
    res.status(503).json({ connected: false, message: 'Database unavailable' });
  }
});

// Retain the working role-based access test.
app.get('/api/manager/access-check', requireRole('Manager'), (req, res) => {
  res.json({ message: 'Manager access granted', role: 'Manager' });
});
