import supabase from '../db/client';
import { BadRequestError, NotFoundError, ForbiddenError } from '../utils/errors';
import { Club, Court, ClubOpenHours, PricingRule, CourtType } from '../types/database';
import { createAuditLog } from '../utils/audit';

// ============================================
// Club Management
// ============================================

interface CreateClubParams {
    ownerId: string;
    name: string;
    address: string;
    city: string;
    country: string;
    timezone: string;
    latitude: number;
    longitude: number;
}

export async function createClub(params: CreateClubParams): Promise<Club> {
    const locationWKT = `SRID=4326;POINT(${params.longitude} ${params.latitude})`;

    const { data: club, error } = await supabase
        .from('clubs')
        .insert({
            owner_user_id: params.ownerId,
            name: params.name,
            address: params.address,
            city: params.city,
            country: params.country,
            timezone: params.timezone,
            location: locationWKT,
            is_active: true
        })
        .select()
        .single();

    if (error) {
        throw new BadRequestError(`Failed to create club: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: params.ownerId,
        action: 'CLUB_CREATED',
        entity_type: 'club',
        entity_id: club.id,
        metadata: { name: params.name, city: params.city }
    });

    return club;
}

export async function getOwnerClubs(ownerId: string): Promise<Club[]> {
    const { data: clubs, error } = await supabase
        .from('clubs')
        .select('*')
        .eq('owner_user_id', ownerId)
        .order('created_at', { ascending: false });

    if (error) {
        throw new BadRequestError(`Failed to fetch clubs: ${error.message}`);
    }

    return clubs || [];
}

export async function getClubById(clubId: string, ownerId: string): Promise<Club> {
    const { data: club, error } = await supabase
        .from('clubs')
        .select('*')
        .eq('id', clubId)
        .single();

    if (error || !club) {
        throw new NotFoundError('Club not found');
    }

    if (club.owner_user_id !== ownerId) {
        throw new ForbiddenError('You do not own this club');
    }

    return club;
}

interface UpdateClubParams {
    name?: string;
    address?: string;
    city?: string;
    country?: string;
    timezone?: string;
    latitude?: number;
    longitude?: number;
    is_active?: boolean;
}

export async function updateClub(
    clubId: string,
    ownerId: string,
    params: UpdateClubParams
): Promise<Club> {
    // Verify ownership
    await getClubById(clubId, ownerId);

    const updateData: Record<string, unknown> = {};
    if (params.name !== undefined) updateData.name = params.name;
    if (params.address !== undefined) updateData.address = params.address;
    if (params.city !== undefined) updateData.city = params.city;
    if (params.country !== undefined) updateData.country = params.country;
    if (params.timezone !== undefined) updateData.timezone = params.timezone;
    if (params.is_active !== undefined) updateData.is_active = params.is_active;
    if (params.latitude !== undefined && params.longitude !== undefined) {
        updateData.location = `SRID=4326;POINT(${params.longitude} ${params.latitude})`;
    }

    const { data: club, error } = await supabase
        .from('clubs')
        .update(updateData)
        .eq('id', clubId)
        .select()
        .single();

    if (error) {
        throw new BadRequestError(`Failed to update club: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: ownerId,
        action: 'CLUB_UPDATED',
        entity_type: 'club',
        entity_id: clubId,
        metadata: updateData
    });

    return club;
}

// ============================================
// Court Management
// ============================================

interface CreateCourtParams {
    clubId: string;
    ownerId: string;
    name: string;
    type: CourtType;
}

export async function createCourt(params: CreateCourtParams): Promise<Court> {
    // Verify ownership
    await getClubById(params.clubId, params.ownerId);

    const { data: court, error } = await supabase
        .from('courts')
        .insert({
            club_id: params.clubId,
            name: params.name,
            type: params.type,
            is_active: true
        })
        .select()
        .single();

    if (error) {
        throw new BadRequestError(`Failed to create court: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: params.ownerId,
        action: 'COURT_CREATED',
        entity_type: 'court',
        entity_id: court.id,
        metadata: { club_id: params.clubId, name: params.name, type: params.type }
    });

    return court;
}

export async function getClubCourts(clubId: string, ownerId: string): Promise<Court[]> {
    // Verify ownership
    await getClubById(clubId, ownerId);

    const { data: courts, error } = await supabase
        .from('courts')
        .select('*')
        .eq('club_id', clubId)
        .order('name');

    if (error) {
        throw new BadRequestError(`Failed to fetch courts: ${error.message}`);
    }

    return courts || [];
}

interface UpdateCourtParams {
    name?: string;
    type?: CourtType;
    is_active?: boolean;
}

export async function updateCourt(
    courtId: string,
    ownerId: string,
    params: UpdateCourtParams
): Promise<Court> {
    // Fetch court and verify ownership
    const { data: court, error: fetchError } = await supabase
        .from('courts')
        .select('*, clubs!inner(owner_user_id)')
        .eq('id', courtId)
        .single();

    if (fetchError || !court) {
        throw new NotFoundError('Court not found');
    }

    if ((court as any).clubs.owner_user_id !== ownerId) {
        throw new ForbiddenError('You do not own this court');
    }

    const updateData: Record<string, unknown> = {};
    if (params.name !== undefined) updateData.name = params.name;
    if (params.type !== undefined) updateData.type = params.type;
    if (params.is_active !== undefined) updateData.is_active = params.is_active;

    const { data: updatedCourt, error } = await supabase
        .from('courts')
        .update(updateData)
        .eq('id', courtId)
        .select()
        .single();

    if (error) {
        throw new BadRequestError(`Failed to update court: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: ownerId,
        action: 'COURT_UPDATED',
        entity_type: 'court',
        entity_id: courtId,
        metadata: updateData
    });

    return updatedCourt;
}

export async function deleteCourt(courtId: string, ownerId: string): Promise<void> {
    // Fetch court and verify ownership
    const { data: court, error: fetchError } = await supabase
        .from('courts')
        .select('*, clubs!inner(owner_user_id)')
        .eq('id', courtId)
        .single();

    if (fetchError || !court) {
        throw new NotFoundError('Court not found');
    }

    if ((court as any).clubs.owner_user_id !== ownerId) {
        throw new ForbiddenError('You do not own this court');
    }

    // Check for future bookings
    const now = new Date().toISOString();
    const { data: futureBookings } = await supabase
        .from('bookings')
        .select('id')
        .eq('court_id', courtId)
        .in('status', ['PENDING_PAYMENT', 'CONFIRMED'])
        .gt('start_at', now)
        .limit(1);

    if (futureBookings && futureBookings.length > 0) {
        throw new BadRequestError('Cannot delete court with future bookings. Deactivate it instead.');
    }

    // Soft delete by deactivating
    const { error } = await supabase
        .from('courts')
        .update({ is_active: false })
        .eq('id', courtId);

    if (error) {
        throw new BadRequestError(`Failed to delete court: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: ownerId,
        action: 'COURT_DELETED',
        entity_type: 'court',
        entity_id: courtId,
        metadata: {}
    });
}

// ============================================
// Open Hours Management
// ============================================

interface SetOpenHoursParams {
    clubId: string;
    ownerId: string;
    hours: Array<{
        weekday: number; // 0-6 (Sunday-Saturday)
        open_time: string; // HH:MM:SS
        close_time: string; // HH:MM:SS
    }>;
}

export async function setClubOpenHours(params: SetOpenHoursParams): Promise<ClubOpenHours[]> {
    // Verify ownership
    await getClubById(params.clubId, params.ownerId);

    // Delete existing hours
    await supabase
        .from('club_open_hours')
        .delete()
        .eq('club_id', params.clubId);

    // Insert new hours
    const hoursToInsert = params.hours.map(h => ({
        club_id: params.clubId,
        weekday: h.weekday,
        open_time: h.open_time,
        close_time: h.close_time
    }));

    const { data: hours, error } = await supabase
        .from('club_open_hours')
        .insert(hoursToInsert)
        .select();

    if (error) {
        throw new BadRequestError(`Failed to set open hours: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: params.ownerId,
        action: 'CLUB_HOURS_UPDATED',
        entity_type: 'club',
        entity_id: params.clubId,
        metadata: { hours_count: hoursToInsert.length }
    });

    return hours || [];
}

export async function getClubOpenHours(clubId: string, ownerId: string): Promise<ClubOpenHours[]> {
    // Verify ownership
    await getClubById(clubId, ownerId);

    const { data: hours, error } = await supabase
        .from('club_open_hours')
        .select('*')
        .eq('club_id', clubId)
        .order('weekday');

    if (error) {
        throw new BadRequestError(`Failed to fetch open hours: ${error.message}`);
    }

    return hours || [];
}

// ============================================
// Pricing Rules Management
// ============================================

interface CreatePricingRuleParams {
    clubId: string;
    ownerId: string;
    courtId?: string;
    weekday?: number;
    start_time: string;
    end_time: string;
    price_total: number; // in cents
    currency: string;
}

export async function createPricingRule(params: CreatePricingRuleParams): Promise<PricingRule> {
    // Verify ownership
    await getClubById(params.clubId, params.ownerId);

    // If court specified, verify it belongs to the club
    if (params.courtId) {
        const { data: court, error } = await supabase
            .from('courts')
            .select('id')
            .eq('id', params.courtId)
            .eq('club_id', params.clubId)
            .single();

        if (error || !court) {
            throw new BadRequestError('Court does not belong to this club');
        }
    }

    const { data: rule, error } = await supabase
        .from('pricing_rules')
        .insert({
            club_id: params.clubId,
            court_id: params.courtId || null,
            weekday: params.weekday ?? null,
            start_time: params.start_time,
            end_time: params.end_time,
            price_total: params.price_total,
            currency: params.currency
        })
        .select()
        .single();

    if (error) {
        throw new BadRequestError(`Failed to create pricing rule: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: params.ownerId,
        action: 'PRICING_RULE_CREATED',
        entity_type: 'pricing_rule',
        entity_id: rule.id,
        metadata: { club_id: params.clubId, price_total: params.price_total }
    });

    return rule;
}

export async function getClubPricingRules(clubId: string, ownerId: string): Promise<PricingRule[]> {
    // Verify ownership
    await getClubById(clubId, ownerId);

    const { data: rules, error } = await supabase
        .from('pricing_rules')
        .select('*')
        .eq('club_id', clubId)
        .order('weekday')
        .order('start_time');

    if (error) {
        throw new BadRequestError(`Failed to fetch pricing rules: ${error.message}`);
    }

    return rules || [];
}

export async function deletePricingRule(ruleId: string, ownerId: string): Promise<void> {
    // Fetch rule and verify ownership
    const { data: rule, error: fetchError } = await supabase
        .from('pricing_rules')
        .select('*, clubs!inner(owner_user_id)')
        .eq('id', ruleId)
        .single();

    if (fetchError || !rule) {
        throw new NotFoundError('Pricing rule not found');
    }

    if ((rule as any).clubs.owner_user_id !== ownerId) {
        throw new ForbiddenError('You do not own this pricing rule');
    }

    const { error } = await supabase
        .from('pricing_rules')
        .delete()
        .eq('id', ruleId);

    if (error) {
        throw new BadRequestError(`Failed to delete pricing rule: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: ownerId,
        action: 'PRICING_RULE_DELETED',
        entity_type: 'pricing_rule',
        entity_id: ruleId,
        metadata: {}
    });
}

// ============================================
// Bookings & Revenue
// ============================================

interface BookingWithDetails {
    id: string;
    type: string;
    status: string;
    start_at: string;
    end_at: string;
    price_total: number;
    currency: string;
    created_at: string;
    court: { id: string; name: string };
    user: { id: string; first_name: string; last_name: string };
}

export async function getClubBookings(
    clubId: string,
    ownerId: string,
    options: { from?: string; to?: string; status?: string } = {}
): Promise<BookingWithDetails[]> {
    // Verify ownership
    await getClubById(clubId, ownerId);

    let query = supabase
        .from('bookings')
        .select(`
            id, type, status, start_at, end_at, price_total, currency, created_at,
            courts!inner(id, name),
            users!inner(id, first_name, last_name)
        `)
        .eq('club_id', clubId)
        .order('start_at', { ascending: false });

    if (options.from) {
        query = query.gte('start_at', options.from);
    }
    if (options.to) {
        query = query.lte('start_at', options.to);
    }
    if (options.status) {
        query = query.eq('status', options.status);
    }

    const { data: bookings, error } = await query;

    if (error) {
        throw new BadRequestError(`Failed to fetch bookings: ${error.message}`);
    }

    return (bookings || []).map((b: any) => ({
        id: b.id,
        type: b.type,
        status: b.status,
        start_at: b.start_at,
        end_at: b.end_at,
        price_total: b.price_total,
        currency: b.currency,
        created_at: b.created_at,
        court: { id: b.courts.id, name: b.courts.name },
        user: { id: b.users.id, first_name: b.users.first_name, last_name: b.users.last_name }
    }));
}

interface RevenueStats {
    total_bookings: number;
    total_revenue: number;
    confirmed_bookings: number;
    cancelled_bookings: number;
    currency: string;
}

export async function getClubRevenue(
    clubId: string,
    ownerId: string,
    options: { from?: string; to?: string } = {}
): Promise<RevenueStats> {
    // Verify ownership
    await getClubById(clubId, ownerId);

    let query = supabase
        .from('bookings')
        .select('status, price_total, currency')
        .eq('club_id', clubId);

    if (options.from) {
        query = query.gte('start_at', options.from);
    }
    if (options.to) {
        query = query.lte('start_at', options.to);
    }

    const { data: bookings, error } = await query;

    if (error) {
        throw new BadRequestError(`Failed to fetch revenue: ${error.message}`);
    }

    const stats: RevenueStats = {
        total_bookings: 0,
        total_revenue: 0,
        confirmed_bookings: 0,
        cancelled_bookings: 0,
        currency: 'EUR'
    };

    for (const booking of bookings || []) {
        stats.total_bookings++;
        stats.currency = booking.currency;

        if (booking.status === 'CONFIRMED') {
            stats.confirmed_bookings++;
            stats.total_revenue += booking.price_total;
        } else if (booking.status === 'CANCELLED' || booking.status === 'REFUNDED') {
            stats.cancelled_bookings++;
        }
    }

    return stats;
}

export async function getClubPayouts(
    clubId: string,
    ownerId: string
): Promise<any[]> {
    // Verify ownership
    await getClubById(clubId, ownerId);

    const { data: payouts, error } = await supabase
        .from('payouts')
        .select('*')
        .eq('club_id', clubId)
        .order('week_start', { ascending: false });

    if (error) {
        throw new BadRequestError(`Failed to fetch payouts: ${error.message}`);
    }

    return payouts || [];
}
