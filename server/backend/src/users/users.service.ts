import supabase from '../db/client';
import { User } from '../types/database';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';
import { createAuditLog } from '../utils/audit';

interface UpdateProfileData {
    first_name?: string;
    last_name?: string;
    email?: string | null;
    level?: number;
    date_of_birth?: string | null;
    avatar_url?: string | null;
    strong_hand?: 'LEFT' | 'RIGHT' | null;
    preferred_court_side?: 'LEFT' | 'RIGHT' | null;
    preferred_time_of_day?: 'MORNING' | 'AFTERNOON' | 'EVENING' | null;
}

interface UserStats {
    matches_played: number;
    matches_won: number;
    win_rate: number;
    current_streak: number;
    level: number;
    points: number;
    rank: number;
}

interface LeaderboardEntry {
    rank: number;
    user: {
        id: string;
        first_name: string;
        last_name: string;
        level: number;
        points: number;
    };
    points: number;
    matches_played: number;
    win_rate: number;
}

/**
 * Get current user's profile
 */
export async function getProfile(userId: string): Promise<User> {
    const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .is('deleted_at', null)
        .single();

    if (error || !user) {
        throw new NotFoundError('User not found');
    }

    return user;
}

/**
 * Update user profile
 */
export async function updateProfile(
    userId: string,
    data: UpdateProfileData
): Promise<User> {
    // Check if email is being updated and if it's already taken
    if (data.email) {
        const { data: existingUser } = await supabase
            .from('users')
            .select('id')
            .eq('email', data.email)
            .neq('id', userId)
            .is('deleted_at', null)
            .single();

        if (existingUser) {
            throw new ConflictError('Email already in use');
        }
    }

    // Build update object (only include defined fields, including null to clear)
    const updateData: Partial<User> = {};
    if (data.first_name !== undefined) updateData.first_name = data.first_name;
    if (data.last_name !== undefined) updateData.last_name = data.last_name;
    if (data.email !== undefined) updateData.email = data.email;
    if (data.level !== undefined) updateData.level = data.level;
    if (data.date_of_birth !== undefined) updateData.date_of_birth = data.date_of_birth;
    if (data.avatar_url !== undefined) updateData.avatar_url = data.avatar_url;
    if (data.strong_hand !== undefined) updateData.strong_hand = data.strong_hand;
    if (data.preferred_court_side !== undefined) updateData.preferred_court_side = data.preferred_court_side;
    if (data.preferred_time_of_day !== undefined) updateData.preferred_time_of_day = data.preferred_time_of_day;

    const { data: updatedUser, error } = await supabase
        .from('users')
        .update(updateData)
        .eq('id', userId)
        .select()
        .single();

    if (error || !updatedUser) {
        logger.error('Failed to update profile', error);
        throw new BadRequestError('Failed to update profile');
    }

    // Audit log
    await createAuditLog({
        actor_user_id: userId,
        action: 'USER_PROFILE_UPDATED',
        entity_type: 'user',
        entity_id: userId,
        metadata: { updated_fields: Object.keys(updateData) }
    });

    return updatedUser;
}

/**
 * Get user statistics
 */
export async function getStats(userId: string): Promise<UserStats> {
    // Get user's level and points
    const { data: user } = await supabase
        .from('users')
        .select('level, points')
        .eq('id', userId)
        .single();

    if (!user) {
        throw new NotFoundError('User not found');
    }

    // Get user's event participations
    const { data: userEvents } = await supabase
        .from('event_participants')
        .select('event_id')
        .eq('user_id', userId)
        .eq('status', 'ACTIVE');

    const eventIds = userEvents?.map(e => e.event_id) || [];

    // Get user's bookings
    const { data: userBookings } = await supabase
        .from('bookings')
        .select('id')
        .eq('user_id', userId)
        .eq('type', 'PRIVATE')
        .eq('status', 'CONFIRMED');

    const bookingIds = userBookings?.map(b => b.id) || [];

    // Get matches where user participated
    // For events: match_results where event_id is in user's event participations
    // For private bookings: match_results where booking_id is in user's bookings
    let allMatches: any[] = [];

    if (eventIds.length > 0) {
        const { data: eventMatches } = await supabase
            .from('match_results')
            .select('id, score, event_id, booking_id, created_at')
            .eq('status', 'CONFIRMED')
            .in('event_id', eventIds);

        if (eventMatches) {
            allMatches = [...allMatches, ...eventMatches];
        }
    }

    if (bookingIds.length > 0) {
        const { data: privateMatches } = await supabase
            .from('match_results')
            .select('id, score, event_id, booking_id, created_at')
            .eq('status', 'CONFIRMED')
            .in('booking_id', bookingIds);

        if (privateMatches) {
            allMatches = [...allMatches, ...privateMatches];
        }
    }
    const matches_played = allMatches.length;

    // Calculate matches won by parsing score JSONB
    let matches_won = 0;
    const matchResults: Array<{ won: boolean; date: string }> = [];

    for (const match of allMatches) {
        try {
            const score = typeof match.score === 'string' 
                ? JSON.parse(match.score) 
                : match.score;

            // Score format: { team1: [player1_id, player2_id], team2: [player3_id, player4_id], team1_score: 6, team2_score: 4 }
            const team1Players = score.team1 || [];
            const team2Players = score.team2 || [];
            const team1Score = score.team1_score || 0;
            const team2Score = score.team2_score || 0;

            const userInTeam1 = team1Players.includes(userId);
            const userInTeam2 = team2Players.includes(userId);

            if (userInTeam1 && team1Score > team2Score) {
                matches_won++;
                matchResults.push({ won: true, date: match.created_at || new Date().toISOString() });
            } else if (userInTeam2 && team2Score > team1Score) {
                matches_won++;
                matchResults.push({ won: true, date: match.created_at || new Date().toISOString() });
            } else if (userInTeam1 || userInTeam2) {
                matchResults.push({ won: false, date: match.created_at || new Date().toISOString() });
            }
        } catch (e) {
            logger.warn('Failed to parse match score', { matchId: match.id, error: e });
        }
    }

    // Calculate win rate
    const win_rate = matches_played > 0 ? (matches_won / matches_played) * 100 : 0;

    // Calculate current streak (consecutive wins/losses from most recent)
    let current_streak = 0;
    if (matchResults.length > 0) {
        // Sort by date descending (most recent first)
        matchResults.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        
        const firstResult = matchResults[0];
        const isWinning = firstResult.won;
        
        for (const result of matchResults) {
            if (result.won === isWinning) {
                current_streak++;
            } else {
                break;
            }
        }
        
        // Streak is negative for losses
        if (!isWinning) {
            current_streak = -current_streak;
        }
    }

    // Calculate rank based on points
    const { data: rankData } = await supabase
        .rpc('get_user_rank', { user_id: userId })
        .single();

    // Fallback rank calculation if RPC doesn't exist
    let rank = 1;
    if (rankData) {
        rank = rankData.rank || 1;
    } else {
        // Manual rank calculation
        const { data: usersAbove } = await supabase
            .from('users')
            .select('id')
            .gt('points', user.points)
            .is('deleted_at', null)
            .eq('role', 'USER');

        rank = (usersAbove?.length || 0) + 1;
    }

    return {
        matches_played,
        matches_won,
        win_rate: Math.round(win_rate * 100) / 100, // Round to 2 decimal places
        current_streak,
        level: user.level,
        points: user.points,
        rank
    };
}

/**
 * Get public user profile (excluding sensitive data)
 */
export async function getUserProfile(userId: string): Promise<Partial<User>> {
    const { data: user, error } = await supabase
        .from('users')
        .select('id, first_name, last_name, gender, level, points, trust_score, strong_hand, preferred_court_side, preferred_time_of_day, created_at')
        .eq('id', userId)
        .is('deleted_at', null)
        .single();

    if (error || !user) {
        throw new NotFoundError('User not found');
    }

    return user;
}

/**
 * Get leaderboard
 */
export async function getLeaderboard(
    limit: number = 50,
    offset: number = 0,
    city?: string
): Promise<LeaderboardEntry[]> {
    // Build query
    let query = supabase
        .from('users')
        .select(`
            id,
            first_name,
            last_name,
            level,
            points
        `)
        .is('deleted_at', null)
        .eq('role', 'USER')
        .order('points', { ascending: false })
        .order('created_at', { ascending: true }) // Tie-breaker
        .range(offset, offset + limit - 1);

    // Apply city filter if provided (would need to join with bookings/clubs)
    // For MVP, we'll skip city filter as it requires complex joins
    // TODO: Implement city filter when needed

    const { data: users, error } = await query;

    if (error) {
        logger.error('Failed to fetch leaderboard', error);
        throw new BadRequestError('Failed to fetch leaderboard');
    }

    if (!users || users.length === 0) {
        return [];
    }

    // Get match stats for each user
    const leaderboard: LeaderboardEntry[] = [];

    for (let i = 0; i < users.length; i++) {
        const user = users[i];
        const rank = offset + i + 1;

        // Get user's match stats (simplified - count confirmed match_results)
        const { data: eventParticipations } = await supabase
            .from('event_participants')
            .select('event_id')
            .eq('user_id', user.id)
            .eq('status', 'ACTIVE');

        const { data: userBookings } = await supabase
            .from('bookings')
            .select('id')
            .eq('user_id', user.id)
            .eq('type', 'PRIVATE')
            .eq('status', 'CONFIRMED');

        const eventIds = eventParticipations?.map(e => e.event_id) || [];
        const bookingIds = userBookings?.map(b => b.id) || [];

        // Count matches
        let matches_played = 0;
        if (eventIds.length > 0 || bookingIds.length > 0) {
            // Build OR condition for Supabase
            const conditions: string[] = [];
            if (eventIds.length > 0) {
                conditions.push(`event_id.in.(${eventIds.join(',')})`);
            }
            if (bookingIds.length > 0) {
                conditions.push(`booking_id.in.(${bookingIds.join(',')})`);
            }
            
            const { count: matchesCount } = await supabase
                .from('match_results')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'CONFIRMED')
                .or(conditions.join(','));

            matches_played = matchesCount || 0;
        }

        // Calculate win rate (simplified - would need to parse scores)
        // For MVP, return 0 if no matches
        const win_rate = matches_played > 0 ? 50 : 0; // Placeholder

        leaderboard.push({
            rank,
            user: {
                id: user.id,
                first_name: user.first_name,
                last_name: user.last_name,
                level: user.level,
                points: user.points
            },
            points: user.points,
            matches_played,
            win_rate
        });
    }

    return leaderboard;
}

/**
 * Soft delete user account
 * Nullifies email/phone to free up unique constraints for re-registration,
 * and removes auth identities (Google/Apple) so they can be re-linked.
 */
export async function deleteAccount(userId: string): Promise<void> {
    const { error } = await supabase
        .from('users')
        .update({
            deleted_at: new Date().toISOString(),
            email: null,
            phone_number: null,
        })
        .eq('id', userId);

    if (error) {
        logger.error('Failed to delete account', error);
        throw new BadRequestError('Failed to delete account');
    }

    // Remove social login identities so they can be re-linked on new signup
    await supabase
        .from('user_auth_identities')
        .delete()
        .eq('user_id', userId);

    // Audit log
    await createAuditLog({
        actor_user_id: userId,
        action: 'USER_ACCOUNT_DELETED',
        entity_type: 'user',
        entity_id: userId
    });
}
