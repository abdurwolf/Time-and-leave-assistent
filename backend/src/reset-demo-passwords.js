
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const emails = [
  'employee@example.test',
  'manager@example.test'
];

const credentials = [];

try {
  for (const email of emails) {
    const password = randomBytes(24).toString('base64url');
    const hash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `UPDATE user_accounts
       SET password_hash = $1
       WHERE employee_id = (
         SELECT employee_id
         FROM employees
         WHERE email = $2
       )
       RETURNING account_id`,
      [hash, email]
    );

    if (result.rowCount !== 1) {
      throw new Error(`Account not found: ${email}`);
    }

    credentials.push(`${email}: ${password}`);
    console.log(`Updated account: ${email}`);
  }

  writeFileSync(
    new URL('../.demo-credentials.local', import.meta.url),
    credentials.join('\n') + '\n',
    { encoding: 'utf8', mode: 0o600 }
  );

  console.log('Demo passwords saved privately.');

} catch (error) {
  console.error('Reset failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
