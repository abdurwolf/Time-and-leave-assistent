import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'smart-time-leave-backend',
    stage: 'sprint-1-setup'
  });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});
