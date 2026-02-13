import supabase from '../db/client';
import { BadRequestError } from '../utils/errors';
import { logger } from '../utils/logger';

interface PriceResult {
    amount: number;
    currency: string;
}

/**
 * Calculate price for a court slot
 * Matches pricing rules based on club, court, weekday, and time
 * Price is prorated by duration (e.g., 90 min = 1.5x hourly rate)
 * @param durationMinutes - Booking duration in minutes (default: 60)
 */
export async function calculateSlotPrice(
    clubId: string,
    courtId: string,
    startTime: Date,
    durationMinutes: number = 60
): Promise<PriceResult> {
    const weekday = startTime.getDay();
    const timeOfDay = startTime.toTimeString().substring(0, 8); // HH:MM:SS format

    // Fetch all pricing rules for this club and filter in JS
    // (avoids complex PostgREST nested or/and filter issues)
    const { data: allRules, error } = await supabase
        .from('pricing_rules')
        .select('*')
        .eq('club_id', clubId);

    if (error) {
        logger.error('Pricing rules query error', { clubId, courtId, weekday, timeOfDay, error: error.message });
        throw new BadRequestError('No pricing available for this slot');
    }

    type RuleRow = { court_id: string | null; weekday: number | null; start_time: string; end_time: string; price_total: number; currency: string };
    const allTypedRules = (allRules || []) as RuleRow[];

    // Filter: court must match or be null, weekday must match or be null, time must be in range
    const typedRules = allTypedRules.filter(r => {
        if (r.court_id !== null && r.court_id !== courtId) return false;
        if (r.weekday !== null && r.weekday !== weekday) return false;
        if (r.start_time > timeOfDay) return false;
        if (r.end_time < timeOfDay) return false;
        return true;
    });

    if (typedRules.length === 0) {
        logger.error('No pricing rule found', { clubId, courtId, weekday, timeOfDay, totalRulesForClub: allTypedRules.length });
        throw new BadRequestError('No pricing available for this slot');
    }

    // Sort by specificity (most specific first)
    const sortedRules = typedRules.sort((a, b) => {
        const scoreA = (a.court_id ? 2 : 0) + (a.weekday !== null ? 1 : 0);
        const scoreB = (b.court_id ? 2 : 0) + (b.weekday !== null ? 1 : 0);
        return scoreB - scoreA;
    });

    const selectedRule = sortedRules[0];

    // Calculate price based on duration (hourly rate * hours)
    // e.g., 30€/hour for 90 min = 30 * 1.5 = 45€
    const hours = durationMinutes / 60;
    const amount = Math.round(selectedRule.price_total * hours);

    return {
        amount,
        currency: selectedRule.currency
    };
}

/**
 * Validate that price is divisible by 4 (for public games)
 */
export function validatePublicGamePrice(price: number): boolean {
    return price % 4 === 0;
}

/**
 * Calculate platform fee
 */
export function calculatePlatformFee(amount: number): number {
    const feeBps = parseInt(process.env.STRIPE_PLATFORM_FEE_BPS || '1000'); // 10% default
    return Math.floor((amount * feeBps) / 10000);
}

/**
 * Calculate join price for public game (total / 4)
 */
export function calculateJoinPrice(totalPrice: number): number {
    if (!validatePublicGamePrice(totalPrice)) {
        throw new BadRequestError('Price must be divisible by 4 for public games');
    }
    return totalPrice / 4;
}
