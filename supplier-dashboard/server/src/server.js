import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB, requireEnv } from './db.js';
import authRoutes from './routes/auth.js';
import requestRoutes from './routes/requests.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

requireEnv('MONGODB_URI', 'JWT_SECRET');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // correct client IPs for rate limiting behind a proxy

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, cb) {
      // Allow same-origin / server-to-server requests (no Origin header) and listed origins.
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(new Error(`Not allowed by CORS: ${origin}`));
    },
  })
);
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);

app.use('/api', notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 5000;

connectDB(process.env.MONGODB_URI)
  .then(() => {
    app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });

export default app;
