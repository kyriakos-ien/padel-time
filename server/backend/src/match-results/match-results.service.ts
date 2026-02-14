import supabase from '../db/client';
import { MatchResult } from '../types/database';
import { BadRequestError, ConflictError, NotFoundError, ForbiddenError } from '../utils/errors';
import { logger } from '../utils/logger';
import { createAuditLog } from '../utils/audit';
import { calculatePoints, calculateAverageLevel } from './points.service';

interface SubmitMatchResultData {
    team1: string[];
    team2: string[];
    sets: Array<{ team1_score: number; team2_score: number }>;
}

interface ScoreData {
    team1: string[];
    team2: string[];
    sets: Array<{ team1_score: number; team2_score: number }>;
}

const SUBMISSION_WINDOW_HOURS = 24;

/**
 * Submit match result for an event
 * Only event creator can submit within 24 hours after match ends
 */
export async function submitMatchResult(
    userId: string,
    eventId: string,
    data: SubmitMatchResultData
): Promise<MatchResult> {
    // Get event details
    const { data: eventData, error: eventError } = await supabase
        .from('events')
        .select('*, bookings!inner(*, court_slots!inner(*))')
        .eq('id', eventId)
        .single();

    if (eventError || !eventData) {
        throw new NotFoundError('Event not found');
    }

    const event = eventData as { creator_user_id: string; status: string; bookings: { court_slots: { end_at: string } }; booking_id: string };

    // Verify user is event creator
    if (event.creator_user_id !== userId) {
        throw new ForbiddenError('Only event creator can submit match results');
    }

    // Verify event is CONFIRMED
    if (event.status !== 'CONFIRMED') {
        throw new BadRequestError('Event must be confirmed to submit results');
    }

    // Get match end time from slot
    const slot = (event as any).bookings.court_slots;
    const matchEndTime = new Date(slot.end_at);
    const now = new Date();
    const submissionDeadline = new Date(matchEndTime.getTime() + SUBMISSION_WINDOW_HOURS * 60 * 60 * 1000);

    // Check if match has ended
    if (now < matchEndTime) {
        throw new BadRequestError('Match has not ended yet');
    }

    // Check if within submission window
    if (now > submissionDeadline) {
        throw new BadRequestError('Submission window has expired (24 hours after match end)');
    }

    // Check for existing result (first submission wins - reject any existing result)
    const { data: existingResult } = await supabase
        .from('match_results')
        .select('*')
        .eq('event_id', eventId)
        .single();

    if (existingResult) {
        throw new ConflictError('Match result already exists for this event');
    }

    // Get event participants
    const { data: participantsData } = await supabase
        .from('event_participants')
        .select('user_id, team')
        .eq('event_id', eventId)
        .eq('status', 'ACTIVE');

    const participants = (participantsData || []) as { user_id: string }[];
    if (participants.length !== 4) {
        throw new BadRequestError('Event must have exactly 4 active participants');
    }

    const participantIds = participants.map(p => p.user_id);

    // Validate team assignments
    const allPlayers = [...data.team1, ...data.team2];
    if (allPlayers.length !== 4) {
        throw new BadRequestError('Must specify exactly 4 players (2 per team)');
    }

    // Check all participants are included
    for (const playerId of allPlayers) {
        if (!participantIds.includes(playerId)) {
            throw new BadRequestError(`Player ${playerId} is not a participant in this event`);
        }
    }

    // Check no duplicates
    const uniquePlayers = new Set(allPlayers);
    if (uniquePlayers.size !== 4) {
        throw new BadRequestError('Each player can only be in one team');
    }

    // Verify submitter is in one of the teams
    if (!data.team1.includes(userId) && !data.team2.includes(userId)) {
        throw new BadRequestError('Submitter must be in one of the teams');
    }

    // Validate score format
    validateScoreFormat(data.sets);

    // Determine winner
    const winner = determineWinner(data.sets);
    if (!winner) {
        throw new BadRequestError('Invalid score: One team must win 2 sets');
    }

    // Create score JSONB object
    const score: ScoreData = {
        team1: data.team1,
        team2: data.team2,
        sets: data.sets
    };

    // Create match result
    const { data: matchResultData, error: insertError } = await (supabase as any)
        .from('match_results')
        .insert({
            event_id: eventId,
            booking_id: event.booking_id,
            score: score,
            status: 'SUBMITTED',
            submitted_by_user_id: userId,
            confirmed_by_user_ids: []
        })
        .select()
        .single();

    const matchResult = matchResultData as MatchResult | null;
    if (insertError || !matchResult) {
        logger.error('Failed to create match result', insertError);
        throw new BadRequestError('Failed to submit match result');
    }

    // Audit log
    await createAuditLog({
        actor_user_id: userId,
        action: 'MATCH_RESULT_SUBMITTED',
        entity_type: 'match_result',
        entity_id: matchResult.id,
        metadata: { event_id: eventId, score }
    });

    return matchResult;
}

/**
 * Confirm a submitted match result
 * Must be a participant from the opposing team
 */
export async function confirmMatchResult(
    userId: string,
    matchResultId: string
): Promise<MatchResult> {
    // Get match result
    const { data: matchResultData, error: matchError } = await supabase
        .from('match_results')
        .select('*, events!inner(*)')
        .eq('id', matchResultId)
        .single();

    const matchResult = matchResultData as (MatchResult & { event_id?: string }) | null;
    if (matchError || !matchResult) {
        throw new NotFoundError('Match result not found');
    }

    // Verify status is SUBMITTED
    if (matchResult.status !== 'SUBMITTED') {
        throw new BadRequestError(`Match result is not in SUBMITTED status (current: ${matchResult.status})`);
    }

    // Verify user is participant in the event
    const { data: participant } = await supabase
        .from('event_participants')
        .select('*')
        .eq('event_id', matchResult.event_id!)
        .eq('user_id', userId)
        .eq('status', 'ACTIVE')
        .single();

    if (!participant) {
        throw new ForbiddenError('You must be a participant in this event to confirm');
    }

    // Parse score to determine teams
    const score = typeof matchResult.score === 'string'
        ? JSON.parse(matchResult.score)
        : matchResult.score;

    const team1Players = score.team1 || [];
    const team2Players = score.team2 || [];

    // Determine submitter's team
    const submitterTeam1 = team1Players.includes(matchResult.submitted_by_user_id);
    
    // User must be in opposing team
    if (submitterTeam1 && team1Players.includes(userId)) {
        throw new ForbiddenError('You must be from the opposing team to confirm');
    }
    if (!submitterTeam1 && team2Players.includes(userId)) {
        throw new ForbiddenError('You must be from the opposing team to confirm');
    }

    // Check if already confirmed
    if (matchResult.confirmed_by_user_ids.includes(userId)) {
        throw new ConflictError('You have already confirmed this match result');
    }

    // Add user to confirmed_by_user_ids
    const updatedConfirmedBy = [...matchResult.confirmed_by_user_ids, userId];

    // Update match result status to CONFIRMED and add confirmer
    const { data: updatedResult, error: updateError } = await supabase
        .from('match_results')
        .update({
            status: 'CONFIRMED',
            confirmed_by_user_ids: updatedConfirmedBy
        })
        .eq('id', matchResultId)
        .select()
        .single();

    if (updateError || !updatedResult) {
        logger.error('Failed to confirm match result', updateError);
        throw new BadRequestError('Failed to confirm match result');
    }

    // Update points for all participants
    await updatePointsForMatch(updatedResult);

    // Audit log
    await createAuditLog({
        actor_user_id: userId,
        action: 'MATCH_RESULT_CONFIRMED',
        entity_type: 'match_result',
        entity_id: matchResultId,
        metadata: { event_id: event.event_id || matchResult.event_id }
    });

    return updatedResult;
}

/**
 * Get match result for an event
 */
export async function getMatchResultForEvent(
    eventId: string
): Promise<MatchResult | null> {
    const { data: matchResult, error } = await supabase
        .from('match_results')
        .select('*')
        .eq('event_id', eventId)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

    if (error || !matchResult) {
        return null;
    }

    return matchResult;
}

/**
 * Get match result by ID
 */
export async function getMatchResult(
    matchResultId: string,
    userId?: string
): Promise<MatchResult> {
    const { data: matchResult, error } = await supabase
        .from('match_results')
        .select('*')
        .eq('id', matchResultId)
        .single();

    if (error || !matchResult) {
        throw new NotFoundError('Match result not found');
    }

    // If userId provided, verify user is participant
    if (userId) {
        const eventId = matchResult.event_id;
        if (eventId) {
            const { data: participant } = await supabase
                .from('event_participants')
                .select('id')
                .eq('event_id', eventId)
                .eq('user_id', userId)
                .eq('status', 'ACTIVE')
                .single();

            if (!participant) {
                throw new ForbiddenError('You must be a participant to view this match result');
            }
        }
    }

    return matchResult;
}

/**
 * Validate score format (best of 3 sets)
 */
function validateScoreFormat(sets: Array<{ team1_score: number; team2_score: number }>): void {
    if (sets.length < 2 || sets.length > 3) {
        throw new BadRequestError('Must have 2 or 3 sets (best of 3)');
    }

    for (const set of sets) {
        if (typeof set.team1_score !== 'number' || typeof set.team2_score !== 'number') {
            throw new BadRequestError('Each set must have team1_score and team2_score as numbers');
        }

        if (set.team1_score < 0 || set.team1_score > 7 || set.team2_score < 0 || set.team2_score > 7) {
            throw new BadRequestError('Scores must be between 0 and 7');
        }

        // Cannot be a tie
        if (set.team1_score === set.team2_score) {
            throw new BadRequestError('Sets cannot be tied');
        }
    }
}

/**
 * Determine winner from sets (returns 'team1', 'team2', or null if invalid)
 */
function determineWinner(sets: Array<{ team1_score: number; team2_score: number }>): 'team1' | 'team2' | null {
    let team1Wins = 0;
    let team2Wins = 0;

    for (const set of sets) {
        if (set.team1_score > set.team2_score) {
            team1Wins++;
        } else if (set.team2_score > set.team1_score) {
            team2Wins++;
        }
    }

    if (team1Wins === 2) return 'team1';
    if (team2Wins === 2) return 'team2';
    return null;
}

/**
 * Update points for all participants when match is confirmed
 * Only awards points for COMPETITIVE matches
 */
async function updatePointsForMatch(matchResult: MatchResult): Promise<void> {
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
    const winner = determineWinner(sets);
    if (!winner) {
        logger.warn('Cannot determine winner from score', { matchResultId: matchResult.id });
        return;
    }

    const winnerTeam = winner === 'team1' ? team1Players : team2Players;
    const loserTeam = winner === 'team1' ? team2Players : team1Players;

    // Get player levels and points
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
    logger.info('Updated points for COMPETITIVE match', {
        matchResultId: matchResult.id,
        eventId: matchResult.event_id,
        winnerTeam,
        loserTeam,
        points,
        winnerLevel,
        loserLevel
    });
}
