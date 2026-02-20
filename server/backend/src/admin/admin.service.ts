import supabase from '../db/client';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { createAuditLog } from '../utils/audit';
import { generateToken } from '../auth/auth.service';
import { sendClubInviteEmail } from '../email/email.service';
import { User, Club } from '../types/database';
import { logger } from '../utils/logger';
import { randomUUID } from 'crypto';

// ============================================
// Helpers
// ============================================

/** Strip characters that have special meaning in PostgREST filter strings (.,()") */
function sanitizeSearch(raw: string): string {
    return raw.replace(/[.,()"%\\]/g, '').trim();
}

// ============================================
// User Management
// ============================================

interface UserWithStats extends User {
    bookings_count?: number;
    events_count?: number;
}

export async function getAllUsers(
    options: { limit?: number; offset?: number; role?: string; search?: string } = {}
): Promise<{ users: UserWithStats[]; total: number }> {
    const limit = options.limit || 50;
    const offset = options.offset || 0;

    let query = supabase
        .from('users')
        .select('*', { count: 'exact' })
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

    if (options.role) {
        query = query.eq('role', options.role);
    }

    if (options.search) {
        const s = sanitizeSearch(options.search);
        if (s) {
            query = query.or(`first_name.ilike.%${s}%,last_name.ilike.%${s}%,email.ilike.%${s}%`);
        }
    }

    const { data: users, error, count } = await query;

    if (error) {
        throw new BadRequestError(`Failed to fetch users: ${error.message}`);
    }

    return {
        users: users || [],
        total: count || 0
    };
}

export async function getUserById(userId: string): Promise<UserWithStats> {
    const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

    if (error || !user) {
        throw new NotFoundError('User not found');
    }

    // Get booking count
    const { count: bookingsCount } = await supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId);

    // Get events count (as participant)
    const { count: eventsCount } = await supabase
        .from('event_participants')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId);

    return {
        ...user,
        bookings_count: bookingsCount || 0,
        events_count: eventsCount || 0
    };
}

interface UpdateUserParams {
    first_name?: string;
    last_name?: string;
    email?: string | null;
    role?: 'USER' | 'CLUB_OWNER' | 'ADMIN';
    level?: number;
    points?: number;
    trust_score?: number;
}

export async function updateUser(
    userId: string,
    params: UpdateUserParams,
    adminUserId: string
): Promise<User> {
    const { data: user, error } = await supabase
        .from('users')
        .update(params)
        .eq('id', userId)
        .select()
        .single();

    if (error) {
        throw new BadRequestError(`Failed to update user: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: adminUserId,
        action: 'ADMIN_USER_UPDATED',
        entity_type: 'user',
        entity_id: userId,
        metadata: params
    });

    logger.info(`Admin ${adminUserId} updated user ${userId}`);

    return user;
}

export async function deleteUser(userId: string, adminUserId: string): Promise<void> {
    // Soft delete — nullify email/phone to free unique constraints for re-registration
    const { error } = await supabase
        .from('users')
        .update({
            deleted_at: new Date().toISOString(),
            email: null,
            phone_number: null,
        })
        .eq('id', userId);

    if (error) {
        throw new BadRequestError(`Failed to delete user: ${error.message}`);
    }

    // Remove social login identities so they can be re-linked on new signup
    await supabase
        .from('user_auth_identities')
        .delete()
        .eq('user_id', userId);

    await createAuditLog({
        actor_user_id: adminUserId,
        action: 'ADMIN_USER_DELETED',
        entity_type: 'user',
        entity_id: userId,
        metadata: {}
    });

    logger.info(`Admin ${adminUserId} deleted user ${userId}`);
}

// ============================================
// Club Management
// ============================================

interface ClubWithOwner extends Club {
    owner?: {
        id: string;
        first_name: string;
        last_name: string;
        email: string | null;
    };
    courts_count?: number;
    bookings_count?: number;
}

export async function getAllClubs(
    options: { limit?: number; offset?: number; city?: string; search?: string } = {}
): Promise<{ clubs: ClubWithOwner[]; total: number }> {
    const limit = options.limit || 50;
    const offset = options.offset || 0;

    let query = supabase
        .from('clubs')
        .select(`
            *,
            users!clubs_owner_user_id_fkey(id, first_name, last_name, email)
        `, { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

    if (options.city) {
        const c = sanitizeSearch(options.city);
        if (c) {
            query = query.ilike('city', `%${c}%`);
        }
    }

    if (options.search) {
        const s = sanitizeSearch(options.search);
        if (s) {
            query = query.or(`name.ilike.%${s}%,city.ilike.%${s}%`);
        }
    }

    const { data: clubs, error, count } = await query;

    if (error) {
        throw new BadRequestError(`Failed to fetch clubs: ${error.message}`);
    }

    return {
        clubs: (clubs || []).map((c: any) => ({
            ...c,
            owner: c.users ? {
                id: c.users.id,
                first_name: c.users.first_name,
                last_name: c.users.last_name,
                email: c.users.email
            } : undefined,
            users: undefined
        })),
        total: count || 0
    };
}

export async function getClubById(clubId: string): Promise<ClubWithOwner> {
    const { data: club, error } = await supabase
        .from('clubs')
        .select(`
            *,
            users!clubs_owner_user_id_fkey(id, first_name, last_name, email)
        `)
        .eq('id', clubId)
        .single();

    if (error || !club) {
        throw new NotFoundError('Club not found');
    }

    // Get courts count
    const { count: courtsCount } = await supabase
        .from('courts')
        .select('id', { count: 'exact', head: true })
        .eq('club_id', clubId);

    // Get bookings count
    const { count: bookingsCount } = await supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('club_id', clubId);

    return {
        ...(club as any),
        owner: (club as any).users ? {
            id: (club as any).users.id,
            first_name: (club as any).users.first_name,
            last_name: (club as any).users.last_name,
            email: (club as any).users.email
        } : undefined,
        users: undefined,
        courts_count: courtsCount || 0,
        bookings_count: bookingsCount || 0
    };
}

interface UpdateClubParams {
    name?: string;
    is_active?: boolean;
    owner_user_id?: string;
}

export async function updateClub(
    clubId: string,
    params: UpdateClubParams,
    adminUserId: string
): Promise<Club> {
    const { data: club, error } = await supabase
        .from('clubs')
        .update(params)
        .eq('id', clubId)
        .select()
        .single();

    if (error) {
        throw new BadRequestError(`Failed to update club: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: adminUserId,
        action: 'ADMIN_CLUB_UPDATED',
        entity_type: 'club',
        entity_id: clubId,
        metadata: params
    });

    logger.info(`Admin ${adminUserId} updated club ${clubId}`);

    return club;
}

// ============================================
// Platform Stats
// ============================================

interface PlatformStats {
    users: {
        total: number;
        players: number;
        club_owners: number;
        admins: number;
        new_this_month: number;
    };
    clubs: {
        total: number;
        active: number;
    };
    bookings: {
        total: number;
        confirmed: number;
        pending: number;
        this_month: number;
    };
    revenue: {
        total: number;
        this_month: number;
        currency: string;
    };
}

export async function getPlatformStats(): Promise<PlatformStats> {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

    // Users stats
    const { count: totalUsers } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .is('deleted_at', null);

    const { count: players } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'USER')
        .is('deleted_at', null);

    const { count: clubOwners } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'CLUB_OWNER')
        .is('deleted_at', null);

    const { count: admins } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'ADMIN')
        .is('deleted_at', null);

    const { count: newUsersThisMonth } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', monthStart)
        .is('deleted_at', null);

    // Clubs stats
    const { count: totalClubs } = await supabase
        .from('clubs')
        .select('id', { count: 'exact', head: true });

    const { count: activeClubs } = await supabase
        .from('clubs')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true);

    // Bookings stats
    const { count: totalBookings } = await supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true });

    const { count: confirmedBookings } = await supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'CONFIRMED');

    const { count: pendingBookings } = await supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'PENDING_PAYMENT');

    const { count: bookingsThisMonth } = await supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', monthStart);

    // Revenue stats
    const { data: allRevenue } = await supabase
        .from('bookings')
        .select('price_total, currency')
        .eq('status', 'CONFIRMED');

    const { data: monthRevenue } = await supabase
        .from('bookings')
        .select('price_total')
        .eq('status', 'CONFIRMED')
        .gte('created_at', monthStart);

    const totalRevenue = (allRevenue || []).reduce((sum, b) => sum + b.price_total, 0);
    const monthlyRevenue = (monthRevenue || []).reduce((sum, b) => sum + b.price_total, 0);

    return {
        users: {
            total: totalUsers || 0,
            players: players || 0,
            club_owners: clubOwners || 0,
            admins: admins || 0,
            new_this_month: newUsersThisMonth || 0
        },
        clubs: {
            total: totalClubs || 0,
            active: activeClubs || 0
        },
        bookings: {
            total: totalBookings || 0,
            confirmed: confirmedBookings || 0,
            pending: pendingBookings || 0,
            this_month: bookingsThisMonth || 0
        },
        revenue: {
            total: totalRevenue,
            this_month: monthlyRevenue,
            currency: 'EUR'
        }
    };
}

// ============================================
// Impersonation
// ============================================

export async function impersonateUser(
    targetUserId: string,
    adminUserId: string
): Promise<{ token: string; user: User }> {
    const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', targetUserId)
        .is('deleted_at', null)
        .single();

    if (error || !user) {
        throw new NotFoundError('User not found');
    }

    const token = generateToken(user.id);

    await createAuditLog({
        actor_user_id: adminUserId,
        action: 'ADMIN_IMPERSONATE',
        entity_type: 'user',
        entity_id: targetUserId,
        metadata: { admin_id: adminUserId }
    });

    logger.warn(`Admin ${adminUserId} impersonating user ${targetUserId}`);

    return { token, user };
}

// ============================================
// Club Owner Invitations (Simplified)
// ============================================

interface InviteClubOwnerParams {
    email: string;
}

interface ClubOwnerInviteResult {
    user: {
        id: string;
        email: string;
    };
    invite_url: string;
    email_sent: boolean;
}

const INVITE_EXPIRY_DAYS = 7;

/**
 * Create an invite for a new club owner
 * Only creates user with invite token - owner fills in club details during onboarding
 */
export async function inviteClubOwner(
    params: InviteClubOwnerParams,
    adminUserId: string
): Promise<ClubOwnerInviteResult> {
    const email = params.email.toLowerCase();

    // Check if email already exists (including soft-deleted users)
    const { data: existingUser } = await supabase
        .from('users')
        .select('id, invite_accepted_at, deleted_at')
        .eq('email', email)
        .single();

    // Generate invite token and expiry
    const inviteToken = randomUUID();
    const inviteExpiresAt = new Date();
    inviteExpiresAt.setDate(inviteExpiresAt.getDate() + INVITE_EXPIRY_DAYS);

    let newUser: any;

    if (existingUser) {
        if (!existingUser.deleted_at) {
            // Active user
            if (existingUser.invite_accepted_at) {
                throw new BadRequestError('A user with this email already exists');
            }
            throw new BadRequestError('An invite is already pending for this email');
        }

        // Soft-deleted user — recycle the row as a fresh invite
        const { data: restoredUser, error: restoreError } = await supabase
            .from('users')
            .update({
                first_name: 'Pending',
                last_name: 'Owner',
                gender: 'MALE',
                role: 'CLUB_OWNER',
                password_hash: null,
                phone_number: null,
                invite_token: inviteToken,
                invite_token_expires_at: inviteExpiresAt.toISOString(),
                invited_at: new Date().toISOString(),
                invite_accepted_at: null,
                deleted_at: null,
            })
            .eq('id', existingUser.id)
            .select()
            .single();

        if (restoreError || !restoredUser) {
            logger.error('Failed to restore deleted user for invite', restoreError);
            throw new BadRequestError('Failed to create invitation');
        }

        newUser = restoredUser;
    } else {
        // No existing user — create new placeholder
        const { data: createdUser, error: userError } = await supabase
            .from('users')
            .insert({
                first_name: 'Pending',
                last_name: 'Owner',
                email,
                gender: 'MALE',
                role: 'CLUB_OWNER',
                level: 1,
                points: 0,
                trust_score: 5.0,
                invite_token: inviteToken,
                invite_token_expires_at: inviteExpiresAt.toISOString(),
                invited_at: new Date().toISOString()
            })
            .select()
            .single();

        if (userError || !createdUser) {
            logger.error('Failed to create user for invite', userError);
            throw new BadRequestError('Failed to create invitation');
        }

        newUser = createdUser;
    }

    // Create audit log
    await createAuditLog({
        actor_user_id: adminUserId,
        action: 'ADMIN_CLUB_OWNER_INVITED',
        entity_type: 'user',
        entity_id: newUser.id,
        metadata: { email }
    });

    logger.info(`Admin ${adminUserId} created club owner invite for ${email}`);

    // Generate invite URL
    const baseUrl = process.env.ADMIN_PANEL_URL || 'https://admin.padeltime.com';
    const inviteUrl = `${baseUrl}/invite/${inviteToken}`;

    // Send invite email
    const emailSent = await sendClubInviteEmail({
        to: email,
        inviteUrl,
        expiresInDays: INVITE_EXPIRY_DAYS
    });

    if (!emailSent) {
        logger.warn(`Failed to send invite email to ${email}, but invite was created`);
    }

    return {
        user: { id: newUser.id, email: newUser.email },
        invite_url: inviteUrl,
        email_sent: emailSent
    };
}

interface PendingInvite {
    id: string;
    email: string;
    invited_at: string;
    days_since_invite: number;
    expired: boolean;
}

/**
 * Get all pending club owner invites (not yet accepted)
 */
export async function getPendingInvites(): Promise<{
    invites: PendingInvite[];
    total: number;
}> {
    const { data: users, error, count } = await supabase
        .from('users')
        .select('id, email, invited_at, invite_token_expires_at', { count: 'exact' })
        .eq('role', 'CLUB_OWNER')
        .not('invited_at', 'is', null)
        .is('invite_accepted_at', null)
        .is('deleted_at', null)
        .order('invited_at', { ascending: false });

    if (error) {
        throw new BadRequestError(`Failed to fetch pending invites: ${error.message}`);
    }

    const now = new Date();
    const invites: PendingInvite[] = (users || []).map(user => {
        const invitedAt = new Date(user.invited_at!);
        const daysSinceInvite = Math.floor((now.getTime() - invitedAt.getTime()) / (1000 * 60 * 60 * 24));
        const expiresAt = user.invite_token_expires_at ? new Date(user.invite_token_expires_at) : null;
        const expired = expiresAt ? expiresAt < now : false;

        return {
            id: user.id,
            email: user.email || '',
            invited_at: user.invited_at!,
            days_since_invite: daysSinceInvite,
            expired
        };
    });

    return {
        invites,
        total: count || 0
    };
}

/**
 * Resend an invite (generate new token)
 */
export async function resendInvite(
    userId: string,
    adminUserId: string
): Promise<{ user: { id: string; email: string }; invite_url: string; email_sent: boolean }> {
    // Verify user exists and has pending invite
    const { data: user, error } = await supabase
        .from('users')
        .select('id, email, invited_at, invite_accepted_at')
        .eq('id', userId)
        .is('deleted_at', null)
        .single();

    if (error || !user) {
        throw new NotFoundError('User not found');
    }

    if (!user.invited_at) {
        throw new BadRequestError('This user was not invited');
    }

    if (user.invite_accepted_at) {
        throw new BadRequestError('This invite has already been accepted');
    }

    // Generate new token
    const newToken = randomUUID();
    const newExpiry = new Date();
    newExpiry.setDate(newExpiry.getDate() + INVITE_EXPIRY_DAYS);

    const { error: updateError } = await supabase
        .from('users')
        .update({
            invite_token: newToken,
            invite_token_expires_at: newExpiry.toISOString()
        })
        .eq('id', userId);

    if (updateError) {
        throw new BadRequestError('Failed to resend invite');
    }

    await createAuditLog({
        actor_user_id: adminUserId,
        action: 'ADMIN_CLUB_OWNER_INVITE_RESENT',
        entity_type: 'user',
        entity_id: userId,
        metadata: {}
    });

    logger.info(`Admin ${adminUserId} resent invite for user ${userId}`);

    const baseUrl = process.env.ADMIN_PANEL_URL || 'https://admin.padeltime.com';
    const inviteUrl = `${baseUrl}/invite/${newToken}`;

    // Send invite email
    const emailSent = await sendClubInviteEmail({
        to: user.email!,
        inviteUrl,
        expiresInDays: INVITE_EXPIRY_DAYS
    });

    if (!emailSent) {
        logger.warn(`Failed to send resend invite email to ${user.email}`);
    }

    return {
        user: { id: user.id, email: user.email! },
        invite_url: inviteUrl,
        email_sent: emailSent
    };
}

/**
 * Cancel a pending club owner invite (soft-delete the placeholder user)
 */
export async function cancelInvite(
    userId: string,
    adminUserId: string
): Promise<void> {
    const { data: user, error } = await supabase
        .from('users')
        .select('id, email, invited_at, invite_accepted_at')
        .eq('id', userId)
        .is('deleted_at', null)
        .single();

    if (error || !user) {
        throw new NotFoundError('User not found');
    }

    if (!user.invited_at) {
        throw new BadRequestError('This user was not invited');
    }

    if (user.invite_accepted_at) {
        throw new BadRequestError('This invite has already been accepted');
    }

    const { error: updateError } = await supabase
        .from('users')
        .update({
            invite_token: null,
            invite_token_expires_at: null,
            deleted_at: new Date().toISOString(),
        })
        .eq('id', userId);

    if (updateError) {
        throw new BadRequestError('Failed to cancel invite');
    }

    await createAuditLog({
        actor_user_id: adminUserId,
        action: 'ADMIN_CLUB_OWNER_INVITE_CANCELLED',
        entity_type: 'user',
        entity_id: userId,
        metadata: { email: user.email }
    });

    logger.info(`Admin ${adminUserId} cancelled invite for user ${userId} (${user.email})`);
}
