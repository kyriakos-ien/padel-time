import supabase from '../db/client';
import { logger } from '../utils/logger';
import { createAuditLog } from '../utils/audit';
import { calculatePoints, calculateAverageLevel } from '../match-results/points.service';

const AUTO_CONFIRM_HOURS = 24;

/**
 * Auto-confirm submitted match results after 24 hours
 * Runs every hour
 */
export async function autoConfirmMatchResults(): Promise<void> {
    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - AUTO_CONFIRM_HOURS);

    logger.info(`Auto-confirming match results submitted before ${cutoffTime.toISOString()}`);

    // Find SUBMITTED results older than 24 hours
    const { data: submittedResults, error: fetchError } = await supabase
        .from('match_results')
        .select('*')
        .eq('status', 'SUBMITTED')
        .lt('created_at', cutoffTime.toISOString());

    if (fetchError) {
        logger.error('Failed to fetch submitted match results', fetchError);
        return;
    }

    if (!submittedResults || submittedResults.length === 0) {
        return;
    }

    logger.info(`Found ${submittedResults.length} match results to auto-confirm`);

    // Auto-confirm each result
    for (const matchResult of submittedResults) {
        try {
            // Update status to CONFIRMED
            const { error: updateError } = await supabase
                .from('match_results')
                .update({ status: 'CONFIRMED' })
                .eq('id', matchResult.id)
                .eq('status', 'SUBMITTED');

            if (updateError) {
                logger.error(`Failed to auto-confirm match result ${matchResult.id}`, updateError);
                continue;
            }

            // Update points for all participants
            await updatePointsForMatch(matchResult);

            // Audit log
            await createAuditLog({
                actor_user_id: null, // System action
                action: 'MATCH_RESULT_AUTO_CONFIRMED',
                entity_type: 'match_result',
                entity_id: matchResult.id,
                metadata: { 
                    event_id: matchResult.event_id,
                    booking_id: matchResult.booking_id,
                    auto_confirm_after_hours: AUTO_CONFIRM_HOURS
                }
            });

            logger.info(`Auto-confirmed match result ${matchResult.id}`);
        } catch (error) {
            logger.error(`Error auto-confirming match result ${matchResult.id}`, error);
        }
    }

    logger.info(`Auto-confirmed ${submittedResults.length} match results`);
}

/**
 * Update points for all participants when match is confirmed
 * Only awards points for COMPETITIVE matches
 */
async function updatePointsForMatch(matchResult: any): Promise<void> {
    // Get event to check match_type
    if (!matchResult.event_id) {
        logger.warn('Match result has no event_id, skipping points update', { matchResultId: matchResult.id });
        return;
    }

    const { data: event } = await supabase
        .from('events')
        .select('match_type')
        .eq('id', matchResult.event_id)
        .single();

    if (!event) {
        logger.warn('Event not found for match result', { matchResultId: matchResult.id, eventId: matchResult.event_id });
        return;
    }

    // Only award points for COMPETITIVE matches
    if (event.match_type !== 'COMPETITIVE') {
        logger.info('Match is FRIENDLY, skipping points update', {
            matchResultId: matchResult.id,
            eventId: matchResult.event_id,
            matchType: event.match_type
        });
        return;
    }

    const score = typeof matchResult.score === 'string'
        ? JSON.parse(matchResult.score)
        : matchResult.score;

    const team1Players = score.team1 || [];
    const team2Players = score.team2 || [];
    const sets = score.sets || [];

    // Determine winner
    let team1Wins = 0;
    let team2Wins = 0;

    for (const set of sets) {
        if (set.team1_score > set.team2_score) {
            team1Wins++;
        } else if (set.team2_score > set.team1_score) {
            team2Wins++;
        }
    }

    if (team1Wins !== 2 && team2Wins !== 2) {
        logger.warn('Cannot determine winner from score', { matchResultId: matchResult.id });
        return;
    }

    const winnerTeam = team1Wins === 2 ? team1Players : team2Players;
    const loserTeam = team1Wins === 2 ? team2Players : team1Players;

    // Get player levels
    const { data: winnerUsers } = await supabase
        .from('users')
        .select('id, level, points')
        .in('id', winnerTeam);

    const { data: loserUsers } = await supabase
        .from('users')
        .select('id, level, points')
        .in('id', loserTeam);

    if (!winnerUsers || !loserUsers || winnerUsers.length !== 2 || loserUsers.length !== 2) {
        logger.warn('Could not fetch all player levels', { matchResultId: matchResult.id });
        return;
    }

    // Calculate average levels
    const winnerLevel = calculateAverageLevel(winnerUsers.map(u => u.level));
    const loserLevel = calculateAverageLevel(loserUsers.map(u => u.level));

    // Calculate points
    const points = calculatePoints(winnerLevel, loserLevel, 'EVENT');

    // Update points for winners (add)
    for (const winner of winnerUsers) {
        const { error: updateError } = await supabase
            .from('users')
            .update({ points: winner.points + points })
            .eq('id', winner.id);

        if (updateError) {
            logger.error(`Failed to update points for winner ${winner.id}`, updateError);
        }
    }

    // For losers, we could deduct points or leave unchanged
    // For now, we'll leave loser points unchanged (adjust if needed)
    logger.info('Updated points for auto-confirmed COMPETITIVE match', {
        matchResultId: matchResult.id,
        eventId: matchResult.event_id,
        winnerTeam,
        loserTeam,
        points,
        winnerLevel,
        loserLevel
    });
}
