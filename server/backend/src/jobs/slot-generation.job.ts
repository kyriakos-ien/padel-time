import supabase from '../db/client';
import { logger } from '../utils/logger';

const DAYS_AHEAD = parseInt(process.env.SLOT_GENERATION_DAYS_AHEAD || '30');

/**
 * Generate 90-minute slots for all active courts
 * Based on club open hours
 */
export async function generateSlots(): Promise<void> {
    logger.info(`Generating slots for next ${DAYS_AHEAD} days`);

    // Get all active clubs with their courts
    const { data: clubs } = await supabase
        .from('clubs')
        .select(`
      id,
      timezone,
      courts!inner(id, is_active),
      club_open_hours(weekday, open_time, close_time)
    `)
        .eq('is_active', true)
        .eq('courts.is_active', true);

    if (!clubs || clubs.length === 0) {
        logger.info('No active clubs found');
        return;
    }

    let totalGenerated = 0;

    for (const club of clubs) {
        for (const court of club.courts) {
            const generated = await generateSlotsForCourt(
                court.id,
                club.club_open_hours,
                club.timezone
            );
            totalGenerated += generated;
        }
    }

    logger.info(`Generated ${totalGenerated} new slots`);
}

/**
 * Generate slots for a specific court
 */
async function generateSlotsForCourt(
    courtId: string,
    openHours: any[],
    timezone: string
): Promise<number> {
    const slots = [];
    const now = new Date();

    for (let dayOffset = 0; dayOffset < DAYS_AHEAD; dayOffset++) {
        const date = new Date(now);
        date.setDate(date.getDate() + dayOffset);
        const weekday = date.getDay();

        // Find open hours for this weekday
        const hours = openHours.filter(h => h.weekday === weekday);

        for (const hour of hours) {
            const openTime = parseTime(hour.open_time);
            const closeTime = parseTime(hour.close_time);

            // Generate 90-minute slots
            let currentTime = openTime;

            while (currentTime + 90 <= closeTime) {
                const startAt = new Date(date);
                startAt.setHours(Math.floor(currentTime / 60));
                startAt.setMinutes(currentTime % 60);
                startAt.setSeconds(0);
                startAt.setMilliseconds(0);

                const endAt = new Date(startAt);
                endAt.setMinutes(endAt.getMinutes() + 90);

                // Only generate future slots
                if (startAt > now) {
                    slots.push({
                        court_id: courtId,
                        start_at: startAt.toISOString(),
                        end_at: endAt.toISOString(),
                        status: 'AVAILABLE'
                    });
                }

                currentTime += 90;
            }
        }
    }

    if (slots.length === 0) {
        return 0;
    }

    // Insert slots (ON CONFLICT DO NOTHING to avoid duplicates)
    const { error } = await supabase
        .from('court_slots')
        .upsert(slots, {
            onConflict: 'court_id,start_at',
            ignoreDuplicates: true
        });

    if (error) {
        logger.error(`Failed to generate slots for court ${courtId}`, error);
        return 0;
    }

    return slots.length;
}

/**
 * Parse time string (HH:MM:SS) to minutes since midnight
 */
function parseTime(timeStr: string): number {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 60 + minutes;
}
