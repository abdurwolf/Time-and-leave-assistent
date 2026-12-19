import serverless from 'serverless-http';
import { app } from '../../backend/src/app.js';
import { initializeDemoDatabase } from '../../backend/src/init-netlify-demo.js';

const handle = serverless(app);
let initialization;

export const handler = async (event, context) => {
  try {
    if (!initialization) {
      initialization = initializeDemoDatabase().catch(error => {
        initialization = undefined;
        throw error;
      });
    }
    await initialization;
    // Netlify rewrites may expose the function path to the adapter.
    if (event.path.startsWith('/.netlify/functions/api')) {
      event.path = '/api' + event.path.slice('/.netlify/functions/api'.length);
    }
    return await handle(event, context);
  } catch {
    return { statusCode: 503, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'Demo service is not configured or is temporarily unavailable.' }) };
  }
};
