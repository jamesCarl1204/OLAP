import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/authRoutes.js';
import staffRoutes from './routes/staffRoutes.js';
import priestRoutes from './routes/priestRoutes.js';
import requestRoutes from './routes/requestRoutes.js';
import { processOutbox } from './services/emailService.js';
import adminRoutes from './routes/adminRoutes.js';
import announcementRoutes from './routes/announcementRoutes.js';
import configRoutes from './routes/configRoutes.js';
import verifyRoutes from './routes/verifyRoutes.js';

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/priest', priestRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/config', configRoutes);
app.use('/api/verify', verifyRoutes);
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Server error.' });
});

setInterval(() => processOutbox().catch((e) => console.error('Outbox error', e)), 30000);
app.listen(process.env.PORT || 4000, () => console.log('API running'));