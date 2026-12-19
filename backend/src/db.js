import 'dotenv/config';
import pg from 'pg';
import { getConnectionString } from '@netlify/database';

const { Pool } = pg;
const hosted = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
const connectionString = process.env.NETLIFY_DB_URL || process.env.DATABASE_URL ||
  (hosted ? getConnectionString() : undefined);

export const usingHostedDatabase = Boolean(hosted || process.env.NETLIFY_DB_URL);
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
