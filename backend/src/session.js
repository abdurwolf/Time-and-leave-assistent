
import 'dotenv/config';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { pool } from './db.js';

const PgSession = connectPgSimple(session);

if (!process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 32) {
  throw new Error('A strong SESSION_SECRET is required');
}

export const sessionMiddleware = session({
  store: new PgSession({
    pool,
    tableName: 'user_sessions',
    createTableIfMissing: !process.env.NETLIFY_DB_URL
  }),

  name: 'g8.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,

  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || Boolean(process.env.NETLIFY_DB_URL),
    sameSite: 'lax',
    maxAge: 60 * 60 * 1000
  }
});
