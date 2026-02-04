import supabase from '../db/client';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { createAuditLog } from '../utils/audit';
import { generateToken } from '../auth/auth.service';
import { User, Club } from '../types/database';
import { logger } from '../utils/logger';
import { randomUUID } from 'crypto';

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
        query = query.or(`first_name.ilike.%${options.search}%,last_name.ilike.%${options.search}%,email.ilike.%${options.search}%`);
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
    // Soft delete
    const { error } = await supabase
        .from('users')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', userId);

    if (error) {
        throw new BadRequestError(`Failed to delete user: ${error.message}`);
    }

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
        query = query.ilike('city', `%${options.city}%`);
    }

    if (options.search) {
        query = query.or(`name.ilike.%${options.search}%,city.ilike.%${options.search}%`);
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
// Club Invitations
// ============================================

interface InviteClubParams {
    name: string;
    address: string;
    city: string;
    country: string;
    postal_code?: string;
    timezone: string;
    latitude: number;
    longitude: number;
    invited_email: string;
    courts_count?: number;
    phone?: string;
}

interface ClubInviteResult {
    club: Club;
    invite_url: string;
}

const INVITE_EXPIRY_DAYS = 7;

/**
 * Create a partial club and generate an invite for the owner
 * Used when onboarding a new club in person
 */
export async function inviteClub(
    params: InviteClubParams,
    adminUserId: string
): Promise<ClubInviteResult> {
    const {
        name,
        address,
        city,
        country,
        postal_code,
        timezone,
        latitude,
        longitude,
        invited_email,
        courts_count,
        phone
    } = params;

    // Check if email is already used by an existing club invite
    const { data: existingClub } = await supabase
        .from('clubs')
        .select('id, name')
        .eq('invited_email', invited_email.toLowerCase())
        .eq('setup_completed', false)
        .single();

    if (existingClub) {
        throw new BadRequestError(`An invite is already pending for ${invited_email} (club: ${existingClub.name})`);
    }

    // Create a placeholder user to satisfy the owner_user_id FK
    // This user will be updated when the invite is accepted
    const { data: placeholderUser, error: userError } = await supabase
        .from('users')
        .insert({
            first_name: 'Pending',
            last_name: 'Owner',
            email: invited_email.toLowerCase(),
            gender: 'MALE', // Default, will be updated
            role: 'CLUB_OWNER',
            level: 1,
            points: 0,
            trust_score: 5.0
        })
        .select()
        .single();

    if (userError || !placeholderUser) {
        // Email might already exist - check if it's a pending owner
        const { data: existingUser } = await supabase
            .from('users')
            .select('id, role')
            .eq('email', invited_email.toLowerCase())
            .is('deleted_at', null)
            .single();

        if (existingUser) {
            throw new BadRequestError('A user with this email already exists');
        }

        logger.error('Failed to create placeholder user', userError);
        throw new BadRequestError('Failed to create invitation');
    }

    // Generate invite token and expiry
    const inviteToken = randomUUID();
    const inviteExpiresAt = new Date();
    inviteExpiresAt.setDate(inviteExpiresAt.getDate() + INVITE_EXPIRY_DAYS);

    // Create the club with invite data
    const locationWKT = `SRID=4326;POINT(${longitude} ${latitude})`;

    const { data: club, error: clubError } = await supabase
        .from('clubs')
        .insert({
            owner_user_id: placeholderUser.id,
            name,
            address,
            city,
            country,
            postal_code: postal_code || null,
            timezone,
            location: locationWKT,
            phone: phone || null,
            is_active: false, // Not active until setup is complete
            setup_completed: false,
            invite_token: inviteToken,
            invite_token_expires_at: inviteExpiresAt.toISOString(),
            invited_email: invited_email.toLowerCase(),
            invited_at: new Date().toISOString()
        })
        .select()
        .single();

    if (clubError || !club) {
        // Cleanup placeholder user if club creation fails
        await supabase.from('users').delete().eq('id', placeholderUser.id);
        logger.error('Failed to create club', clubError);
        throw new BadRequestError('Failed to create club invitation');
    }

    // Create placeholder courts if count specified
    if (courts_count && courts_count > 0) {
        const courtsToCreate = Array.from({ length: courts_count }, (_, i) => ({
            club_id: club.id,
            name: `Court ${i + 1}`,
            type: 'INDOOR' as const,
            sport: 'PADEL' as const,
            is_active: true
        }));

        await supabase.from('courts').insert(courtsToCreate);
    }

    // Create audit log
    await createAuditLog({
        actor_user_id: adminUserId,
        action: 'ADMIN_CLUB_INVITED',
        entity_type: 'club',
        entity_id: club.id,
        metadata: {
            invited_email,
            courts_count
        }
    });

    logger.info(`Admin ${adminUserId} created club invite for ${invited_email} (club: ${name})`);

    // Generate invite URL (frontend will handle this route)
    const baseUrl = process.env.ADMIN_PANEL_URL || 'https://admin.padeltime.com';
    const inviteUrl = `${baseUrl}/invite/${inviteToken}`;

    return {
        club,
        invite_url: inviteUrl
    };
}

/**
 * Get all clubs with pending setup (invites not yet completed)
 */
export async function getPendingInvites(): Promise<{
    clubs: (Club & { owner_email: string; days_since_invite: number })[];
    total: number;
}> {
    const { data: clubs, error, count } = await supabase
        .from('clubs')
        .select('*', { count: 'exact' })
        .eq('setup_completed', false)
        .not('invited_at', 'is', null)
        .order('invited_at', { ascending: false });

    if (error) {
        throw new BadRequestError(`Failed to fetch pending invites: ${error.message}`);
    }

    const now = new Date();
    const enrichedClubs = (clubs || []).map(club => {
        const invitedAt = new Date(club.invited_at!);
        const daysSinceInvite = Math.floor((now.getTime() - invitedAt.getTime()) / (1000 * 60 * 60 * 24));

        return {
            ...club,
            owner_email: club.invited_email || '',
            days_since_invite: daysSinceInvite
        };
    });

    return {
        clubs: enrichedClubs,
        total: count || 0
    };
}

/**
 * Resend an invite (generate new token)
 */
export async function resendInvite(
    clubId: string,
    adminUserId: string
): Promise<{ club: Club; invite_url: string }> {
    // Verify club exists and is pending
    const { data: club, error } = await supabase
        .from('clubs')
        .select('*')
        .eq('id', clubId)
        .eq('setup_completed', false)
        .single();

    if (error || !club) {
        throw new NotFoundError('Pending club invite not found');
    }

    // Generate new token
    const newToken = randomUUID();
    const newExpiry = new Date();
    newExpiry.setDate(newExpiry.getDate() + INVITE_EXPIRY_DAYS);

    const { data: updatedClub, error: updateError } = await supabase
        .from('clubs')
        .update({
            invite_token: newToken,
            invite_token_expires_at: newExpiry.toISOString()
        })
        .eq('id', clubId)
        .select()
        .single();

    if (updateError || !updatedClub) {
        throw new BadRequestError('Failed to resend invite');
    }

    await createAuditLog({
        actor_user_id: adminUserId,
        action: 'ADMIN_CLUB_INVITE_RESENT',
        entity_type: 'club',
        entity_id: clubId,
        metadata: {}
    });

    logger.info(`Admin ${adminUserId} resent invite for club ${clubId}`);

    const baseUrl = process.env.ADMIN_PANEL_URL || 'https://admin.padeltime.com';
    const inviteUrl = `${baseUrl}/invite/${newToken}`;

    return {
        club: updatedClub,
        invite_url: inviteUrl
    };
}

/**
 * Validate an invite token (used by auth flow)
 */
export async function validateInviteToken(token: string): Promise<{
    valid: boolean;
    club?: Club;
    expired?: boolean;
}> {
    const { data: club, error } = await supabase
        .from('clubs')
        .select('*')
        .eq('invite_token', token)
        .single();

    if (error || !club) {
        return { valid: false };
    }

    // Check if already accepted
    if (club.invite_accepted_at) {
        return { valid: false };
    }

    // Check if expired
    if (club.invite_token_expires_at) {
        const expiresAt = new Date(club.invite_token_expires_at);
        if (expiresAt < new Date()) {
            return { valid: false, expired: true, club };
        }
    }

    return { valid: true, club };
}
