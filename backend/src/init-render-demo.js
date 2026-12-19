import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

// Only initialize a new, dedicated demo database. Never reset an existing one.
async function initialize() {
  if (process.env.INIT_DEMO_DATABASE !== 'true') {
    throw new Error('Demo initialization is disabled.');
  }
  const accounts = [
    ['employee@example.test', 'Employee', process.env.DEMO_EMPLOYEE_PASSWORD],
    ['manager@example.test', 'Manager', process.env.DEMO_MANAGER_PASSWORD]
  ];
  if (accounts.some(([, , password]) => !password || password.length < 24)) {
    throw new Error('Demo passwords must each contain at least 24 characters.');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(78124631)');
    const state = await client.query("SELECT to_regclass('public.demo_bootstrap_state') AS marker, to_regclass('public.employees') AS employees");
    if (state.rows[0].marker) {
      await client.query('COMMIT');
      return;
    }
    if (state.rows[0].employees) throw new Error('Refusing to initialize a nonempty database.');
    const readSQL = async name => readFile(new URL('../../database/' + name, import.meta.url), 'utf8');
    const unwrap = sql => sql.replace(/^\s*(BEGIN|COMMIT);\s*$/gm, '');
    for (const name of ['01_create_tables.sql', '02_sample_data.sql', '04_manager_review_notes.sql']) {
      await client.query(unwrap(await readSQL(name)));
    }
    // The holiday dump contains psql commands. Execute only its data and sequence statements.
    const holidaySQL = (await readSQL('05_public_holidays_seed.sql')).split('\n')
      .filter(line => line.startsWith('INSERT INTO public.public_holidays ') ||
                      line.startsWith('SELECT pg_catalog.setval(')).join('\n');
    if (!holidaySQL.includes('INSERT INTO')) throw new Error('Holiday seed is missing.');
    await client.query(holidaySQL);
    for (const [email, role, password] of accounts) {
      const hash = await bcrypt.hash(password, 12);
      const account = await client.query(`INSERT INTO user_accounts (employee_id, password_hash)
        SELECT employee_id, $2 FROM employees WHERE email = $1 RETURNING account_id`, [email, hash]);
      if (account.rowCount !== 1) throw new Error('Demo employee missing.');
      const assigned = await client.query(`INSERT INTO user_roles (account_id, role_id)
        SELECT $1, role_id FROM roles WHERE role_name = $2 RETURNING role_id`, [account.rows[0].account_id, role]);
      if (assigned.rowCount !== 1) throw new Error('Demo role missing.');
    }
    await client.query('CREATE TABLE demo_bootstrap_state (initialized_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
    await client.query('INSERT INTO demo_bootstrap_state DEFAULT VALUES');
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

try {
  await initialize();
  console.log('Demo database ready.');
} catch {
  console.error('Demo database initialization failed. Check database configuration and schema.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
