// Load environment variables FIRST, before any other imports
// This ensures process.env is populated before db/client.ts checks for variables
// Note: Run 'npm run dev' from the backend directory so process.cwd() points to backend/
import dotenv from 'dotenv';
dotenv.config();


import path from 'path';
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorHandler } from './utils/errors';
import { logger } from './utils/logger';
import { initializeJobs } from './jobs/scheduler';

// Import routes (these may import services that use db/client, so dotenv must be loaded first)
import authRoutes from './auth/auth.controller';
import bookingRoutes from './bookings/bookings.controller';
import eventRoutes from './events/events.controller';
import discoveryRoutes from './discovery/discovery.controller';
import webhookRoutes from './payments/webhooks.controller';
import matchResultRoutes from './match-results/match-results.controller';
import userRoutes from './users/users.controller';
import clubOwnerRoutes from './club-owner/club-owner.controller';
import adminRoutes from './admin/admin.controller';
import smsRoutes from './sms/sms.controller';
import placesRoutes from './places/places.controller';


const app: Express = express();
const PORT = process.env.PORT || 3000;

// Trust proxies (ngrok, Fly.io, etc.) so express-rate-limit reads X-Forwarded-For correctly
app.set('trust proxy', 1);

// Middleware
app.use(helmet());
app.use(cors({
    origin: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:8081')
        .split(',')
        .map(o => o.trim()),
    credentials: true,
}));

// Webhook routes need raw body for Stripe signature verification
app.use('/webhooks', express.raw({ type: 'application/json' }), webhookRoutes);

// JSON parsing for all other routes
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
    logger.info(`${req.method} ${req.path}`);
    next();
});

// Health check
app.get('/health', (req: Request, res: Response) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// API routes
app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/club-owner', clubOwnerRoutes);
app.use('/admin', adminRoutes);
app.use('/bookings', bookingRoutes);
app.use('/events', eventRoutes); // Includes /events/:id/match-results and /events/:id/match-result
app.use('/discovery', discoveryRoutes);
app.use('/', discoveryRoutes); // Also mount discovery routes at root for /clubs
app.use('/match-results', matchResultRoutes); // Mount match-results routes at /match-results/:id
app.use('/sms', smsRoutes); // Twilio SMS webhooks
app.use('/places', placesRoutes); // Google Places autocomplete proxy

// Serve admin dashboard static files
const adminDistPath = path.join(__dirname, '../../admin/dist');
app.use(express.static(adminDistPath));

// SPA fallback: serve index.html for non-API GET requests (client-side routing)
app.get('*', (req: Request, res: Response) => {
    res.sendFile(path.join(adminDistPath, 'index.html'));
});

// Error handler (must be last)
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
    logger.info(`🚀 PadelTime backend running on port ${PORT}`);
    logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);

    // Initialize background jobs
    if (process.env.NODE_ENV !== 'test') {
        initializeJobs();
    }
});

export default app;
