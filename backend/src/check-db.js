
import { pool } from './db.js';

try {
  const result = await pool.query(`
    SELECT
      current_database() AS database_name,
      COUNT(*)::int AS employee_count
    FROM employees
  `);

  console.log('Database connected successfully!');
  console.log('Database:', result.rows[0].database_name);
  console.log('Employee records:', result.rows[0].employee_count);

} catch (error) {
  console.error('Database connection failed:', error.message);
  process.exitCode = 1;

} finally {
  await pool.end();
}
