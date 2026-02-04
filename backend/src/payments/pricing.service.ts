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
 */
export async function calculateSlotPrice(
    clubId: string,
    courtId: string,
    startTime: Date
): Promise<PriceResult> {
    const weekday = startTime.getDay();
    const timeOfDay = startTime.toTimeString().substring(0, 5); // HH:MM format

    // Query pricing rules with priority:
    // 1. Specific court + specific weekday
    // 2. Specific court + all weekdays
    // 3. All courts + specific weekday
    // 4. All courts + all weekdays

    const { data: rules, error } = await supabase
        .from('pricing_rules')
        .select('*')
        .eq('club_id', clubId)
        .or(`court_id.eq.${courtId},court_id.is.null`)
        .or(`weekday.eq.${weekday},weekday.is.null`)
        .lte('start_time', timeOfDay)
        .gte('end_time', timeOfDay);

    if (error || !rules || rules.length === 0) {
        logger.error('No pricing rule found', { clubId, courtId, weekday, timeOfDay });
        throw new BadRequestError('No pricing available for this slot');
    }

    type RuleRow = { court_id: string | null; weekday: number | null; price_total: number; currency: string };
    const typedRules = (rules || []) as RuleRow[];

    // Sort by specificity (most specific first)
    const sortedRules = typedRules.sort((a, b) => {
        const scoreA = (a.court_id ? 2 : 0) + (a.weekday !== null ? 1 : 0);
        const scoreB = (b.court_id ? 2 : 0) + (b.weekday !== null ? 1 : 0);
        return scoreB - scoreA;
    });

    const selectedRule = sortedRules[0];

    return {
        amount: selectedRule.price_total,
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
