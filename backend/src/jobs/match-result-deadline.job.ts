import supabase from '../db/client';
import { logger } from '../utils/logger';
import { createAuditLog } from '../utils/audit';

const SUBMISSION_WINDOW_HOURS = 24;

/**
 * Mark competitive games as FRIENDLY if no result submitted within 24 hours after match end
 * Runs every hour
 */
export async function markExpiredGamesAsFriendly(): Promise<void> {
    const now = new Date();
    const deadlineCutoff = new Date(now.getTime() - SUBMISSION_WINDOW_HOURS * 60 * 60 * 1000);

    logger.info(`Marking expired games as FRIENDLY (matches ended before ${deadlineCutoff.toISOString()})`);

    // Find CONFIRMED events with COMPETITIVE match_type that have ended
    const { data: events, error: eventsError } = await supabase
        .from('events')
        .select('id, slot_id, match_type, creator_user_id')
        .eq('status', 'CONFIRMED')
        .eq('match_type', 'COMPETITIVE');

    if (eventsError) {
        logger.error('Failed to fetch events for deadline check', eventsError);
        return;
    }

    if (!events || events.length === 0) {
        return;
    }

    // Get slots for these events to check end times
    const slotIds = events.map(e => e.slot_id).filter(Boolean);
    const { data: slots } = await supabase
        .from('court_slots')
        .select('id, end_at')
        .in('id', slotIds);

    if (!slots || slots.length === 0) {
        return;
    }

    const slotsMap = new Map(slots.map(s => [s.id, s]));

    // Find events that ended more than 24 hours ago
    const expiredEvents = events.filter(event => {
        const slot = slotsMap.get(event.slot_id);
        if (!slot) return false;
        
        const matchEndTime = new Date(slot.end_at);
        return matchEndTime < deadlineCutoff;
    });

    if (expiredEvents.length === 0) {
        return;
    }

    logger.info(`Found ${expiredEvents.length} events that may need to be marked as FRIENDLY`);

    // Check each event for existing match results
    let markedCount = 0;
    for (const event of expiredEvents) {
        try {
            // Check if match result exists
            const { data: matchResult } = await supabase
                .from('match_results')
                .select('id')
                .eq('event_id', event.id)
                .single();

            // If no match result exists, mark as FRIENDLY
            if (!matchResult) {
                const { error: updateError } = await supabase
                    .from('events')
                    .update({ match_type: 'FRIENDLY' })
                    .eq('id', event.id)
                    .eq('match_type', 'COMPETITIVE'); // Only update if still COMPETITIVE (avoid race conditions)

                if (updateError) {
                    logger.error(`Failed to mark event ${event.id} as FRIENDLY`, updateError);
                    continue;
                }

                // Create audit log
                await createAuditLog({
                    actor_user_id: null, // System action
                    action: 'EVENT_MARKED_FRIENDLY_MISSED_DEADLINE',
                    entity_type: 'event',
                    entity_id: event.id,
                    metadata: {
                        reason: 'No match result submitted within 24 hours after match end',
                        deadline_cutoff: deadlineCutoff.toISOString()
                    }
                });

                logger.info(`Marked event ${event.id} as FRIENDLY (no result submitted within deadline)`);
                markedCount++;
            }
        } catch (error) {
            logger.error(`Error processing event ${event.id} for deadline check`, error);
        }
    }

    logger.info(`Marked ${markedCount} events as FRIENDLY due to missed deadline`);
}
