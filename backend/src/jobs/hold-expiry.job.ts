import supabase from '../db/client';
import { logger } from '../utils/logger';

/**
 * Release slots with expired holds
 * Runs every minute
 */
export async function releaseExpiredHolds(): Promise<void> {
    const now = new Date().toISOString();

    // Find expired holds
    const { data: expiredSlots } = await supabase
        .from('court_slots')
        .select('id, booking_id')
        .eq('status', 'HELD')
        .lte('hold_expires_at', now);

    if (!expiredSlots || expiredSlots.length === 0) {
        return;
    }

    logger.info(`Releasing ${expiredSlots.length} expired holds`);

    // Release slots
    const { error: slotError } = await supabase
        .from('court_slots')
        .update({
            status: 'AVAILABLE',
            hold_expires_at: null,
            booking_id: null
        })
        .eq('status', 'HELD')
        .lte('hold_expires_at', now);

    if (slotError) {
        logger.error('Failed to release expired holds', slotError);
        return;
    }

    // Expire associated bookings
    const bookingIds = expiredSlots
        .map(s => s.booking_id)
        .filter(Boolean) as string[];

    if (bookingIds.length > 0) {
        await supabase
            .from('bookings')
            .update({ status: 'EXPIRED' })
            .in('id', bookingIds)
            .eq('status', 'PENDING_PAYMENT');
    }

    logger.info(`Released ${expiredSlots.length} expired holds`);
}
