
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const demoUsers = [
  { email: 'employee@example.test', role: 'Employee' },
  { email: 'manager@example.test', role: 'Manager' }
];

try {
  for (const user of demoUsers) {
    const employeeResult = await pool.query(
      'SELECT employee_id FROM employees WHERE email = $1',
      [user.email]
    );

    if (employeeResult.rows.length === 0) {
      console.log('Demo employee not found:', user.email);
      continue;
    }

    const employeeId = employeeResult.rows[0].employee_id;

    const existing = await pool.query(
      'SELECT account_id FROM user_accounts WHERE employee_id = $1',
      [employeeId]
    );

    if (existing.rows.length > 0) {
      console.log('Account already exists:', user.email);
      continue;
    }

    const password = randomBytes(16).toString('base64url');
    const passwordHash = await bcrypt.hash(password, 12);

    const roleResult = await pool.query(
      'SELECT role_id FROM roles WHERE role_name = $1',
      [user.role]
    );

    if (roleResult.rows.length === 0) {
      throw new Error(`Missing role: ${user.role}`);
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const accountResult = await client.query(
        `INSERT INTO user_accounts (employee_id, password_hash)
         VALUES ($1, $2)
         RETURNING account_id`,
        [employeeId, passwordHash]
      );

      await client.query(
        `INSERT INTO user_roles (account_id, role_id)
         VALUES ($1, $2)`,
        [
          accountResult.rows[0].account_id,
          roleResult.rows[0].role_id
        ]
      );

      await client.query('COMMIT');

      console.log(`Created ${user.role} demo account`);
      console.log(`Email: ${user.email}`);
      console.log(`Password: ${password}`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
} catch (error) {
  console.error('Setup failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
