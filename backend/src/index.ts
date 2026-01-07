import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { errorHandler } from './utils/errors';
import { logger } from './utils/logger';
import { initializeJobs } from './jobs/scheduler';

// Import routes
import authRoutes from './auth/auth.controller';
import bookingRoutes from './bookings/bookings.controller';
import eventRoutes from './events/events.controller';
import discoveryRoutes from './discovery/discovery.controller';
import webhookRoutes from './payments/webhooks.controller';

// Load environment variables
dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());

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
app.use('/bookings', bookingRoutes);
app.use('/events', eventRoutes);
app.use('/discovery', discoveryRoutes);
app.use('/', discoveryRoutes); // Also mount discovery routes at root for /clubs

// 404 handler
app.use((req: Request, res: Response) => {
    res.status(404).json({
        error: {
            message: 'Route not found',
            statusCode: 404
        }
    });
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
