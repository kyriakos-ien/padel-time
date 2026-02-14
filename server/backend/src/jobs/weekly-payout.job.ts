import supabase from '../db/client';
import { logger } from '../utils/logger';
import { createTransfer } from '../payments/stripe.service';
import { calculatePlatformFee } from '../payments/pricing.service';

/**
 * Process weekly payouts to club owners
 * Runs every Monday at 3 AM
 */
export async function processWeeklyPayouts(): Promise<void> {
    const today = new Date();
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - 7);
    weekStart.setHours(0, 0, 0, 0);

    const weekEnd = new Date(today);
    weekEnd.setHours(0, 0, 0, 0);

    logger.info(`Processing payouts for week ${weekStart.toISOString()} to ${weekEnd.toISOString()}`);

    // Get all active clubs
    const { data: clubs } = await supabase
        .from('clubs')
        .select('id, owner_user_id')
        .eq('is_active', true);

    if (!clubs || clubs.length === 0) {
        logger.info('No active clubs found');
        return;
    }

    for (const club of clubs) {
        try {
            await processClubPayout(club.id, weekStart, weekEnd);
        } catch (error) {
            logger.error(`Failed to process payout for club ${club.id}`, error);
        }
    }
}

/**
 * Process payout for a single club
 */
async function processClubPayout(
    clubId: string,
    weekStart: Date,
    weekEnd: Date
): Promise<void> {
    // Check if payout already exists
    const { data: existingPayout } = await supabase
        .from('payouts')
        .select('id')
        .eq('club_id', clubId)
        .eq('week_start', weekStart.toISOString().split('T')[0])
        .eq('week_end', weekEnd.toISOString().split('T')[0])
        .single();

    if (existingPayout) {
        logger.info(`Payout already exists for club ${clubId}`);
        return;
    }

    // Calculate total revenue for the week
    const { data: bookings } = await supabase
        .from('bookings')
        .select('price_total, currency')
        .eq('club_id', clubId)
        .eq('status', 'CONFIRMED')
        .gte('start_at', weekStart.toISOString())
        .lt('start_at', weekEnd.toISOString());

    if (!bookings || bookings.length === 0) {
        logger.info(`No confirmed bookings for club ${clubId} this week`);
        return;
    }

    const totalRevenue = bookings.reduce((sum, b) => sum + b.price_total, 0);
    const platformFee = calculatePlatformFee(totalRevenue);
    const netAmount = totalRevenue - platformFee;

    if (netAmount <= 0) {
        logger.info(`No payout needed for club ${clubId} (net amount: ${netAmount})`);
        return;
    }

    // Create payout record
    const { data: payout, error: payoutError } = await supabase
        .from('payouts')
        .insert({
            club_id: clubId,
            week_start: weekStart.toISOString().split('T')[0],
            week_end: weekEnd.toISOString().split('T')[0],
            amount_gross: totalRevenue,
            amount_platform_fee: platformFee,
            amount_net: netAmount,
            status: 'PENDING'
        })
        .select()
        .single();

    if (payoutError || !payout) {
        logger.error(`Failed to create payout record for club ${clubId}`, payoutError);
        return;
    }

    // TODO: Create Stripe Connect transfer
    // This requires the club to have a connected Stripe account
    // For now, we'll just log and mark as pending

    /*
    try {
      const transfer = await createTransfer(
        netAmount,
        'connected_account_id', // Get from club settings
        {
          club_id: clubId,
          payout_id: payout.id,
          week_start: weekStart.toISOString(),
          week_end: weekEnd.toISOString()
        }
      );
  
      await supabase
        .from('payouts')
        .update({
          status: 'PAID',
          stripe_transfer_id: transfer.id
        })
        .eq('id', payout.id);
  
      logger.info(`Payout processed for club ${clubId}: ${netAmount} cents`);
    } catch (error) {
      logger.error(`Failed to create Stripe transfer for club ${clubId}`, error);
      
      await supabase
        .from('payouts')
        .update({ status: 'FAILED' })
        .eq('id', payout.id);
    }
    */

    logger.info(`Payout created for club ${clubId}: ${netAmount} cents (pending Stripe Connect setup)`);
}
