import cron from 'node-cron';
import { logger } from '../utils/logger';
import { generateSlots } from './slot-generation.job';
import { releaseExpiredHolds } from './hold-expiry.job';
import { expireUnfilledEvents } from './event-deadline.job';
import { processWeeklyPayouts } from './weekly-payout.job';

/**
 * Initialize all cron jobs
 */
export function initializeJobs() {
    logger.info('Initializing background jobs...');

    // Slot generation: Daily at 2 AM
    cron.schedule('0 2 * * *', async () => {
        logger.info('Running slot generation job');
        try {
            await generateSlots();
        } catch (error) {
            logger.error('Slot generation job failed', error);
        }
    });

    // Hold expiry: Every minute
    cron.schedule('* * * * *', async () => {
        try {
            await releaseExpiredHolds();
        } catch (error) {
            logger.error('Hold expiry job failed', error);
        }
    });

    // Event deadline sweep: Every 10 minutes
    cron.schedule('*/10 * * * *', async () => {
        try {
            await expireUnfilledEvents();
        } catch (error) {
            logger.error('Event deadline job failed', error);
        }
    });

    // Weekly payouts: Every Monday at 3 AM
    cron.schedule('0 3 * * 1', async () => {
        logger.info('Running weekly payout job');
        try {
            await processWeeklyPayouts();
        } catch (error) {
            logger.error('Weekly payout job failed', error);
        }
    });

    logger.info('Background jobs initialized successfully');
}
