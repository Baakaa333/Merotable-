import http from 'http';
import express from 'express';
import cors from 'cors';
import { corsOrigin, env } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocket } from './socket.js';
import { errorHandler, notFound } from './middleware/errors.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import orderRoutes from './routes/orders.js';
import callRoutes from './routes/calls.js';
import tableRoutes from './routes/tables.js';
import menuRoutes from './routes/menu.js';
import adminRoutes from './routes/admin.js';
import superAdminRoutes from './routes/superadmin.js';

const app = express();
const server = http.createServer(app);

app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok', app: 'MeroTable' }));

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/calls', callRoutes);
app.use('/api/tables', tableRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/superadmin', superAdminRoutes);

app.use(notFound);
app.use(errorHandler);

initSocket(server);

connectDB()
  .then(() => {
    server.listen(env.port, () => console.log(`MeroTable API listening on http://localhost:${env.port}`));
  })
  .catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
