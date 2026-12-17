
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { pool } from './db.js';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again later.' }
});

// LOGIN
authRouter.post('/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      email.length > 200 ||
      password.length > 256 ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: 'Please enter a valid email and password.'
      });
    }

    const result = await pool.query(
      `SELECT
         a.account_id,
         a.password_hash,
         e.employee_id,
         e.full_name,
         e.email
       FROM user_accounts a
       JOIN employees e ON e.employee_id = a.employee_id
       WHERE LOWER(e.email) = LOWER($1)
         AND a.is_active = TRUE`,
      [email.trim()]
    );

    const account = result.rows[0];

    if (!account ||
        !(await bcrypt.compare(password, account.password_hash))) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    const roleResult = await pool.query(
      `SELECT r.role_name
       FROM user_roles ur
       JOIN roles r ON r.role_id = ur.role_id
       WHERE ur.account_id = $1`,
      [account.account_id]
    );

    const roles = roleResult.rows.map(row => row.role_name);

    if (roles.length === 0) {
      return res.status(403).json({
        message: 'Account has no assigned role.'
      });
    }

    await new Promise((resolve, reject) => {
      req.session.regenerate(error =>
        error ? reject(error) : resolve()
      );
    });

    req.session.user = {
      accountId: account.account_id,
      employeeId: account.employee_id,
      name: account.full_name,
      email: account.email,
      roles
    };

    await new Promise((resolve, reject) => {
      req.session.save(error =>
        error ? reject(error) : resolve()
      );
    });

    res.json({
      message: 'Login successful',
      user: req.session.user
    });

  } catch (error) {
    console.error('Login error:', error.message);

    res.status(500).json({
      message: 'Unable to log in.'
    });
  }
});

// CHECK CURRENT USER
authRouter.get('/me', (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      message: 'Not authenticated'
    });
  }

  res.json({ user: req.session.user });
});

// LOGOUT
authRouter.post('/logout', (req, res) => {
  req.session.destroy(error => {
    if (error) {
      return res.status(500).json({
        message: 'Unable to log out.'
      });
    }

    res.clearCookie('g8.sid', { path: '/' });

    res.json({ message: 'Logged out successfully' });
  });
});
