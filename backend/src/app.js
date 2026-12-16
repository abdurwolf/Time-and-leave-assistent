import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { pool } from './db.js';


export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '20kb' }));


app.get('/api/database-status', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT COUNT(*)::int AS total FROM employees'
    );

    res.json({
      connected: true,
      database: 'smart_time_leave',
      employees: result.rows[0].total
    });

  } catch (error) {
    console.error('Database error:', error.message);

    res.status(503).json({
      connected: false,
      message: 'Database unavailable'
    });
  }
});
