import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;
const connectionString = process.env.NETLIFY_DB_URL || process.env.DATABASE_URL;

export const pool = new Pool(connectionString
  ? { connectionString, connectionTimeoutMillis: 5000, max: 3 }
  : {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      connectionTimeoutMillis: 5000
    });
