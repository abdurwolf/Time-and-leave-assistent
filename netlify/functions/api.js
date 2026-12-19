import serverless from 'serverless-http';
import { app } from '../../backend/src/app.js';

const handle = serverless(app);
export const handler = async (event, context) => {
  if (event.path.startsWith('/.netlify/functions/api')) {
    event.path = '/api' + event.path.slice('/.netlify/functions/api'.length);
  }
  return handle(event, context);
};
