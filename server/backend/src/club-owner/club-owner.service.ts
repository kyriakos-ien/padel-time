import supabase from '../db/client';
import { BadRequestError, NotFoundError, ForbiddenError, ConflictError } from '../utils/errors';
import { Club, Court, ClubOpenHours, PricingRule, CourtType, SportType, SlotDuration, Booking, ClubGuest, ClubStaff, StaffInvite, Gender, RecurrencePattern, RecurringBookingSeries, BookingPlayer, ClubGalleryImage } from '../types/database';
import { randomUUID } from 'crypto';
import { createAuditLog } from '../utils/audit';
import { calculateSlotPrice } from '../payments/pricing.service';
import { logger } from '../utils/logger';
import { sendStaffInviteEmail } from '../email/email.service';
import { geocodeAddress } from '../utils/geocoding';

// ============================================
// Club Management
// ============================================

interface CreateClubParams {
    ownerId: string;
    name: string;
    description: string;
    address: string;
    city: string;
    country: string;
    postal_code: string;
    timezone: string;
    latitude?: number;
    longitude?: number;
    phone: string;
    email: string;
    website?: string | null;
    facebook_url?: string | null;
    instagram_url?: string | null;
    slot_durations?: SlotDuration[];
}

export async function createClub(params: CreateClubParams): Promise<Club> {
    let lat = params.latitude;
    let lng = params.longitude;

    // Auto-geocode from address if coordinates not provided
    if (lat === undefined || lng === undefined) {
        const geo = await geocodeAddress(params.address, params.city, params.country);
        if (geo) {
            lat = geo.latitude;
            lng = geo.longitude;
        } else {
            throw new BadRequestError('Could not determine location from address. Please check the address or try again.');
        }
    }

    const locationWKT = `SRID=4326;POINT(${lng} ${lat})`;

    const { data: club, error } = await supabase
        .from('clubs')
        .insert({
            owner_user_id: params.ownerId,
            name: params.name,
            description: params.description,
            address: params.address,
            city: params.city,
            country: params.country,
            postal_code: params.postal_code,
            timezone: params.timezone,
            location: locationWKT,
            phone: params.phone,
            email: params.email,
            website: params.website || null,
            facebook_url: params.facebook_url || null,
            instagram_url: params.instagram_url || null,
            slot_durations: params.slot_durations || [90],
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

// ============================================
// Atomic Club Onboarding (single transaction)
// ============================================

interface OnboardClubParams {
    ownerId: string;
    club: {
        name: string;
        description: string;
        address: string;
        city: string;
        country: string;
        postal_code: string;
        timezone: string;
        latitude?: number;
        longitude?: number;
        phone: string;
        email: string;
        website?: string | null;
        facebook_url?: string | null;
        instagram_url?: string | null;
        slot_durations?: SlotDuration[];
    };
    hours: Array<{ weekday: number; open_time: string; close_time: string }>;
    courts: Array<{ name: string; type: string; sport?: string }>;
    pricing_rules: Array<{
        weekday?: number;
        start_time: string;
        end_time: string;
        price_total: number;
        currency?: string;
    }>;
}

export async function onboardClub(params: OnboardClubParams): Promise<Club> {
    const { ownerId, club, hours, courts, pricing_rules } = params;

    // Geocode address before the transaction (external HTTP call)
    let lat = club.latitude;
    let lng = club.longitude;

    if (lat === undefined || lng === undefined) {
        const geo = await geocodeAddress(club.address, club.city, club.country);
        if (geo) {
            lat = geo.latitude;
            lng = geo.longitude;
        } else {
            throw new BadRequestError('Could not determine location from address. Please check the address or try again.');
        }
    }

    const locationWKT = `SRID=4326;POINT(${lng} ${lat})`;

    // Build club JSONB (exclude lat/lng, they go into the WKT location)
    const clubJson = {
        name: club.name,
        description: club.description,
        address: club.address,
        city: club.city,
        country: club.country,
        postal_code: club.postal_code,
        timezone: club.timezone,
        phone: club.phone,
        email: club.email,
        website: club.website || null,
        facebook_url: club.facebook_url || null,
        instagram_url: club.instagram_url || null,
        slot_durations: club.slot_durations || [90],
    };

    // Call the atomic PL/pgSQL function
    const { data, error } = await (supabase.rpc as any)('onboard_club', {
        p_owner_id: ownerId,
        p_club: clubJson,
        p_location: locationWKT,
        p_hours: hours,
        p_courts: courts,
        p_pricing_rules: pricing_rules,
    });

    if (error) {
        throw new BadRequestError(`Failed to onboard club: ${error.message}`);
    }

    const result = Array.isArray(data) ? data[0] : data;
    if (!result?.out_club_id) {
        throw new BadRequestError('Onboarding failed: no club ID returned');
    }

    // Fetch the full club record
    const { data: fullClub, error: fetchError } = await supabase
        .from('clubs')
        .select('*')
        .eq('id', result.out_club_id)
        .single();

    if (fetchError || !fullClub) {
        throw new BadRequestError('Club created but failed to fetch details');
    }

    await createAuditLog({
        actor_user_id: ownerId,
        action: 'CLUB_ONBOARDED',
        entity_type: 'club',
        entity_id: fullClub.id,
        metadata: { name: fullClub.name, city: fullClub.city, courts: courts.length, pricing_rules: pricing_rules.length }
    });

    return fullClub;
}

// ============================================
// Club Image Upload
// ============================================

export async function uploadClubImage(params: {
    clubId: string;
    imageType: 'logo' | 'banner';
    buffer: Buffer;
    mimeType: string;
    originalName: string;
}): Promise<string> {
    const { clubId, imageType, buffer, mimeType, originalName } = params;
    const ext = originalName.split('.').pop() || 'jpg';
    const fileName = `${clubId}/${imageType}_${Date.now()}.${ext}`;
    const bucket = 'club-images';

    const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(fileName, buffer, {
            contentType: mimeType,
            upsert: true,
        });

    if (uploadError) {
        throw new BadRequestError(`Failed to upload image: ${uploadError.message}`);
    }

    const { data: urlData } = supabase.storage
        .from(bucket)
        .getPublicUrl(fileName);

    const publicUrl = urlData.publicUrl;

    const column = imageType === 'logo' ? 'logo_url' : 'banner_url';
    const { error: updateError } = await supabase
        .from('clubs')
        .update({ [column]: publicUrl })
        .eq('id', clubId);

    if (updateError) {
        throw new BadRequestError(`Failed to save image URL: ${updateError.message}`);
    }

    return publicUrl;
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
    description?: string;
    address?: string;
    city?: string;
    country?: string;
    postal_code?: string;
    timezone?: string;
    latitude?: number;
    longitude?: number;
    phone?: string;
    email?: string;
    website?: string | null;
    facebook_url?: string | null;
    instagram_url?: string | null;
    slot_durations?: SlotDuration[];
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
    if (params.description !== undefined) updateData.description = params.description;
    if (params.address !== undefined) updateData.address = params.address;
    if (params.city !== undefined) updateData.city = params.city;
    if (params.country !== undefined) updateData.country = params.country;
    if (params.postal_code !== undefined) updateData.postal_code = params.postal_code;
    if (params.timezone !== undefined) updateData.timezone = params.timezone;
    if (params.phone !== undefined) updateData.phone = params.phone;
    if (params.email !== undefined) updateData.email = params.email;
    if (params.website !== undefined) updateData.website = params.website;
    if (params.facebook_url !== undefined) updateData.facebook_url = params.facebook_url;
    if (params.instagram_url !== undefined) updateData.instagram_url = params.instagram_url;
    if (params.slot_durations !== undefined) updateData.slot_durations = params.slot_durations;
    if (params.is_active !== undefined) updateData.is_active = params.is_active;
    if (params.latitude !== undefined && params.longitude !== undefined) {
        updateData.location = `SRID=4326;POINT(${params.longitude} ${params.latitude})`;
    } else if (params.address !== undefined || params.city !== undefined || params.country !== undefined) {
        // Re-geocode when address fields change without explicit coordinates
        const current = await getClubById(clubId, ownerId);
        const address = params.address ?? current.address;
        const city = params.city ?? current.city;
        const country = params.country ?? current.country;
        const geo = await geocodeAddress(address, city, country);
        if (geo) {
            updateData.location = `SRID=4326;POINT(${geo.longitude} ${geo.latitude})`;
        }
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
    sport?: SportType; // Defaults to PADEL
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
            sport: params.sport || 'PADEL',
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
        metadata: { club_id: params.clubId, name: params.name, type: params.type, sport: params.sport || 'PADEL' }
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
    sport?: SportType;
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
    if (params.sport !== undefined) updateData.sport = params.sport;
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
    players_count: number | null;
    checked_in_at: string | null;
    reminder_sent_at: string | null;
    court: { id: string; name: string };
    user: { id: string; first_name: string; last_name: string } | null;
    guest: { id: string; name: string; phone: string } | null;
    event_id?: string;
    series_id?: string;
    series_label?: string;
    notes?: string;
    filled_count?: number;
    roster_names?: string[];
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
            users(id, first_name, last_name),
            club_guests(id, name, phone)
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
        user: b.users ? { id: b.users.id, first_name: b.users.first_name, last_name: b.users.last_name } : null,
        guest: b.club_guests ? { id: b.club_guests.id, name: b.club_guests.name, phone: b.club_guests.phone } : null
    }));
}

interface RevenueStats {
    total_bookings: number;
    total_revenue: number;
    confirmed_bookings: number;
    cancelled_bookings: number;
    scheduled_revenue: number;
    scheduled_bookings: number;
    currency: string;
}

interface DetailedRevenueStats extends RevenueStats {
    // By booking type
    revenue_by_type: {
        online: number;  // PRIVATE + PUBLIC_EVENT
        manual: number;  // MANUAL
    };
    bookings_by_type: {
        online: number;
        manual: number;
    };
    // Previous period comparison
    previous_period: {
        total_revenue: number;
        total_bookings: number;
    } | null;
    // Daily breakdown for charts
    daily_breakdown: Array<{
        date: string;
        revenue: number;
        bookings: number;
    }>;
    // Hourly breakdown for peak analysis
    hourly_breakdown: Array<{
        hour: number;
        revenue: number;
        bookings: number;
    }>;
    // Day of week breakdown
    weekday_breakdown: Array<{
        weekday: number;
        revenue: number;
        bookings: number;
    }>;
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
        scheduled_revenue: 0,
        scheduled_bookings: 0,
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

// ============================================
// Manual Booking (Walk-in customers)
// ============================================

interface CreateManualBookingParams {
    clubId: string;
    ownerId: string;
    courtId: string;
    startAt: string;  // ISO datetime
    durationMinutes: number;  // 60, 90, or 120
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    notes?: string;
}

interface ManualBookingResult {
    booking: Booking;
    guest: ClubGuest;
    slot: any;
}

/**
 * Create a manual booking for a walk-in customer
 * - Finds or creates a guest record
 * - Creates or finds a slot for the time
 * - Creates a confirmed booking (no payment needed)
 */
export async function createManualBooking(params: CreateManualBookingParams): Promise<ManualBookingResult> {
    // Verify ownership
    await getClubById(params.clubId, params.ownerId);

    // Verify court belongs to club
    const { data: court, error: courtError } = await supabase
        .from('courts')
        .select('*')
        .eq('id', params.courtId)
        .eq('club_id', params.clubId)
        .eq('is_active', true)
        .single();

    if (courtError || !court) {
        throw new NotFoundError('Court not found or does not belong to this club');
    }

    // Parse and validate times
    const startTime = new Date(params.startAt);
    const endTime = new Date(startTime.getTime() + params.durationMinutes * 60 * 1000);

    if (isNaN(startTime.getTime())) {
        throw new BadRequestError('Invalid start time');
    }

    // Normalize phone number (remove spaces)
    const normalizedPhone = params.customerPhone.replace(/\s+/g, '');

    // Find or create guest
    let guest: ClubGuest;
    const { data: existingGuest } = await supabase
        .from('club_guests')
        .select('*')
        .eq('club_id', params.clubId)
        .eq('phone', normalizedPhone)
        .single();

    if (existingGuest) {
        guest = existingGuest;
        // Update name if different
        if (existingGuest.name !== params.customerName) {
            await supabase
                .from('club_guests')
                .update({ name: params.customerName, email: params.customerEmail || existingGuest.email })
                .eq('id', existingGuest.id);
        }
    } else {
        const { data: newGuest, error: guestError } = await supabase
            .from('club_guests')
            .insert({
                club_id: params.clubId,
                name: params.customerName,
                phone: normalizedPhone,
                email: params.customerEmail || null,
                notes: params.notes || null
            })
            .select()
            .single();

        if (guestError || !newGuest) {
            throw new BadRequestError(`Failed to create guest: ${guestError?.message}`);
        }
        guest = newGuest;
    }

    // Check for existing slot at this time
    const { data: existingSlot } = await supabase
        .from('court_slots')
        .select('*')
        .eq('court_id', params.courtId)
        .eq('start_at', startTime.toISOString())
        .single();

    let slot: any;

    if (existingSlot) {
        // Slot exists - check if available
        if (existingSlot.status !== 'AVAILABLE') {
            throw new ConflictError('This time slot is not available');
        }
        slot = existingSlot;
    } else {
        // Create new slot
        const { data: newSlot, error: slotError } = await supabase
            .from('court_slots')
            .insert({
                court_id: params.courtId,
                start_at: startTime.toISOString(),
                end_at: endTime.toISOString(),
                status: 'AVAILABLE'
            })
            .select()
            .single();

        if (slotError || !newSlot) {
            throw new BadRequestError(`Failed to create slot: ${slotError?.message}`);
        }
        slot = newSlot;
    }

    // Calculate price (based on duration)
    let priceTotal = 0;
    let currency = 'EUR';
    try {
        const price = await calculateSlotPrice(params.clubId, params.courtId, startTime, params.durationMinutes);
        priceTotal = price.amount;
        currency = price.currency;
    } catch {
        // If no pricing rule, default to 0 (club handles payment offline)
        logger.warn(`No pricing rule found for manual booking at club ${params.clubId}`);
    }

    // Create booking
    const { data: booking, error: bookingError } = await supabase
        .from('bookings')
        .insert({
            type: 'MANUAL',
            user_id: null,  // No app user
            guest_id: guest.id,
            club_id: params.clubId,
            court_id: params.courtId,
            slot_id: slot.id,
            start_at: startTime.toISOString(),
            end_at: endTime.toISOString(),
            status: 'CONFIRMED',  // Manual bookings are immediately confirmed
            price_total: priceTotal,
            currency: currency
        })
        .select()
        .single();

    if (bookingError || !booking) {
        throw new BadRequestError(`Failed to create booking: ${bookingError?.message}`);
    }

    // Update slot to BOOKED
    await supabase
        .from('court_slots')
        .update({
            status: 'BOOKED',
            booking_id: booking.id
        })
        .eq('id', slot.id);

    // Create audit log
    await createAuditLog({
        actor_user_id: params.ownerId,
        action: 'MANUAL_BOOKING_CREATED',
        entity_type: 'booking',
        entity_id: booking.id,
        metadata: {
            guest_id: guest.id,
            guest_name: params.customerName,
            guest_phone: normalizedPhone,
            court_id: params.courtId,
            start_at: startTime.toISOString(),
            duration_minutes: params.durationMinutes
        }
    });

    logger.info(`Manual booking created: ${booking.id} for guest ${guest.id} by owner ${params.ownerId}`);

    return { booking, guest, slot };
}

// ============================================
// Booking Update (Move/Reschedule)
// ============================================

interface UpdateBookingParams {
    bookingId: string;
    clubId: string;
    actorUserId: string;
    courtId?: string;
    startAt?: string;
    status?: 'CANCELLED';
}

/**
 * Update a booking (move to different court/time or cancel)
 * Used by club owners and staff to reschedule bookings via drag-and-drop
 */
export async function updateBookingWithAccess(params: UpdateBookingParams): Promise<Booking> {
    // Fetch the booking and verify it belongs to this club
    const { data: booking, error: fetchError } = await supabase
        .from('bookings')
        .select('*')
        .eq('id', params.bookingId)
        .eq('club_id', params.clubId)
        .single();

    if (fetchError || !booking) {
        throw new NotFoundError('Booking not found or does not belong to this club');
    }

    // Only allow updates to confirmed bookings
    if (booking.status !== 'CONFIRMED' && params.status !== 'CANCELLED') {
        throw new BadRequestError(`Cannot update booking with status: ${booking.status}`);
    }

    // Handle cancellation
    if (params.status === 'CANCELLED') {
        const { data: updated, error: updateError } = await supabase
            .from('bookings')
            .update({ status: 'CANCELLED', cancelled_by: 'ADMIN', updated_at: new Date().toISOString() })
            .eq('id', params.bookingId)
            .select()
            .single();

        if (updateError) {
            throw new BadRequestError(`Failed to cancel booking: ${updateError.message}`);
        }

        // Free up the slot
        await supabase
            .from('court_slots')
            .update({ status: 'AVAILABLE', booking_id: null })
            .eq('booking_id', params.bookingId);

        await createAuditLog({
            actor_user_id: params.actorUserId,
            action: 'BOOKING_CANCELLED',
            entity_type: 'booking',
            entity_id: params.bookingId,
            metadata: { cancelled_by: 'club_staff' }
        });

        logger.info(`Booking cancelled: ${params.bookingId} by ${params.actorUserId}`);
        return updated as Booking;
    }

    // Handle move (court and/or time change)
    // Detach from recurring series when moving a booking
    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (booking.series_id) {
        updates.series_id = null;
    }
    const oldCourtId = booking.court_id;
    const oldStartAt = booking.start_at;
    const oldEndAt = booking.end_at;

    // Calculate booking duration from existing booking
    const bookingStart = new Date(booking.start_at);
    const bookingEnd = new Date(booking.end_at);
    const durationMs = bookingEnd.getTime() - bookingStart.getTime();

    // Determine new values
    const newCourtId = params.courtId || booking.court_id;
    let newStartAt: Date;
    let newEndAt: Date;

    if (params.startAt) {
        newStartAt = new Date(params.startAt);
        newEndAt = new Date(newStartAt.getTime() + durationMs);
        updates.start_at = newStartAt.toISOString();
        updates.end_at = newEndAt.toISOString();
    } else {
        newStartAt = bookingStart;
        newEndAt = bookingEnd;
    }

    if (params.courtId && params.courtId !== booking.court_id) {
        // Verify new court belongs to this club
        const { data: court, error: courtError } = await supabase
            .from('courts')
            .select('id, club_id')
            .eq('id', params.courtId)
            .eq('club_id', params.clubId)
            .single();

        if (courtError || !court) {
            throw new BadRequestError('Target court not found or does not belong to this club');
        }
        updates.court_id = params.courtId;
    }

    // Check for conflicts on the target court/time (excluding current booking)
    const { data: conflicts, error: conflictError } = await supabase
        .from('bookings')
        .select('id')
        .eq('court_id', newCourtId)
        .eq('status', 'CONFIRMED')
        .neq('id', params.bookingId)
        .lt('start_at', newEndAt.toISOString())
        .gt('end_at', newStartAt.toISOString());

    if (conflictError) {
        throw new BadRequestError(`Failed to check conflicts: ${conflictError.message}`);
    }

    if (conflicts && conflicts.length > 0) {
        throw new ConflictError('Time slot is already occupied by another booking');
    }

    // Update the booking
    const { data: updated, error: updateError } = await supabase
        .from('bookings')
        .update(updates)
        .eq('id', params.bookingId)
        .select()
        .single();

    if (updateError) {
        throw new BadRequestError(`Failed to update booking: ${updateError.message}`);
    }

    // Update slot references if court or time changed
    if (params.courtId !== oldCourtId || params.startAt) {
        // Free old slot
        await supabase
            .from('court_slots')
            .update({ status: 'AVAILABLE', booking_id: null })
            .eq('booking_id', params.bookingId);

        // Find or create new slot and mark as booked
        // First try to find existing slot
        const { data: existingSlot } = await supabase
            .from('court_slots')
            .select('id')
            .eq('court_id', newCourtId)
            .eq('start_at', newStartAt.toISOString())
            .eq('end_at', newEndAt.toISOString())
            .single();

        if (existingSlot) {
            await supabase
                .from('court_slots')
                .update({ status: 'BOOKED', booking_id: params.bookingId })
                .eq('id', existingSlot.id);
        }
        // If no slot exists, the booking still works - slots are optional for manual bookings
    }

    await createAuditLog({
        actor_user_id: params.actorUserId,
        action: 'BOOKING_UPDATED',
        entity_type: 'booking',
        entity_id: params.bookingId,
        metadata: {
            old_court_id: oldCourtId,
            new_court_id: newCourtId,
            old_start_at: oldStartAt,
            new_start_at: updates.start_at || oldStartAt,
            old_end_at: oldEndAt,
            new_end_at: updates.end_at || oldEndAt
        }
    });

    logger.info(`Booking updated: ${params.bookingId} by ${params.actorUserId}`);
    return updated as Booking;
}

// ============================================
// Club Guests Management
// ============================================

export async function getClubGuests(
    clubId: string,
    ownerId: string
): Promise<ClubGuest[]> {
    // Verify ownership
    await getClubById(clubId, ownerId);

    const { data: guests, error } = await supabase
        .from('club_guests')
        .select('*')
        .eq('club_id', clubId)
        .order('name');

    if (error) {
        throw new BadRequestError(`Failed to fetch guests: ${error.message}`);
    }

    return guests || [];
}

// ============================================
// Access-Verified Functions (middleware already verified access)
// These functions skip ownership checks since middleware handles it
// ============================================

/**
 * Get clubs where user is owner OR staff
 */
export async function getUserClubs(userId: string, isAdmin: boolean): Promise<(Club & { owner_email?: string })[]> {
    if (isAdmin) {
        // Superadmin sees all clubs with owner info
        const { data: clubs, error } = await supabase
            .from('clubs')
            .select('*, users!owner_user_id(email)')
            .order('created_at', { ascending: false });

        if (error) {
            throw new BadRequestError(`Failed to fetch clubs: ${error.message}`);
        }

        // Flatten owner email into club object
        return (clubs || []).map((club: any) => ({
            ...club,
            owner_email: club.users?.email || null,
            users: undefined // Remove nested users object
        }));
    }

    // Get clubs where user is owner
    const { data: ownedClubs, error: ownedError } = await supabase
        .from('clubs')
        .select('*')
        .eq('owner_user_id', userId);

    if (ownedError) {
        throw new BadRequestError(`Failed to fetch owned clubs: ${ownedError.message}`);
    }

    // Get clubs where user is staff
    const { data: staffRecords, error: staffError } = await supabase
        .from('club_staff')
        .select('club_id')
        .eq('user_id', userId);

    if (staffError) {
        throw new BadRequestError(`Failed to fetch staff clubs: ${staffError.message}`);
    }

    const staffClubIds = (staffRecords || []).map(s => s.club_id);

    if (staffClubIds.length === 0) {
        return ownedClubs || [];
    }

    const { data: staffClubs, error: clubsError } = await supabase
        .from('clubs')
        .select('*')
        .in('id', staffClubIds);

    if (clubsError) {
        throw new BadRequestError(`Failed to fetch staff clubs: ${clubsError.message}`);
    }

    // Merge and dedupe
    const allClubs = [...(ownedClubs || []), ...(staffClubs || [])];
    const seen = new Set<string>();
    return allClubs.filter(c => {
        if (seen.has(c.id)) return false;
        seen.add(c.id);
        return true;
    }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function getClubByIdWithAccess(clubId: string): Promise<Club> {
    const { data: club, error } = await supabase
        .from('clubs')
        .select('*')
        .eq('id', clubId)
        .single();

    if (error || !club) {
        throw new NotFoundError('Club not found');
    }

    return club;
}

export async function updateClubWithAccess(
    clubId: string,
    params: UpdateClubParams
): Promise<Club> {
    const updateData: Record<string, unknown> = {};
    if (params.name !== undefined) updateData.name = params.name;
    if (params.description !== undefined) updateData.description = params.description;
    if (params.address !== undefined) updateData.address = params.address;
    if (params.city !== undefined) updateData.city = params.city;
    if (params.country !== undefined) updateData.country = params.country;
    if (params.postal_code !== undefined) updateData.postal_code = params.postal_code;
    if (params.timezone !== undefined) updateData.timezone = params.timezone;
    if (params.phone !== undefined) updateData.phone = params.phone;
    if (params.email !== undefined) updateData.email = params.email;
    if (params.website !== undefined) updateData.website = params.website;
    if (params.facebook_url !== undefined) updateData.facebook_url = params.facebook_url;
    if (params.instagram_url !== undefined) updateData.instagram_url = params.instagram_url;
    if (params.slot_durations !== undefined) updateData.slot_durations = params.slot_durations;
    if (params.is_active !== undefined) updateData.is_active = params.is_active;
    if (params.latitude !== undefined && params.longitude !== undefined) {
        updateData.location = `SRID=4326;POINT(${params.longitude} ${params.latitude})`;
    } else if (params.address !== undefined || params.city !== undefined || params.country !== undefined) {
        // Re-geocode when address fields change without explicit coordinates
        // Fetch current club data to fill in unchanged fields
        const current = await getClubByIdWithAccess(clubId);
        const address = params.address ?? current.address;
        const city = params.city ?? current.city;
        const country = params.country ?? current.country;
        const geo = await geocodeAddress(address, city, country);
        if (geo) {
            updateData.location = `SRID=4326;POINT(${geo.longitude} ${geo.latitude})`;
        }
        // If geocoding fails on update, we just keep the old coordinates (non-blocking)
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

    return club;
}

interface CreateCourtWithAccessParams {
    clubId: string;
    name: string;
    type: CourtType;
    sport?: SportType;
}

export async function createCourtWithAccess(params: CreateCourtWithAccessParams): Promise<Court> {
    const { data: court, error } = await supabase
        .from('courts')
        .insert({
            club_id: params.clubId,
            name: params.name,
            type: params.type,
            sport: params.sport || 'PADEL',
            is_active: true
        })
        .select()
        .single();

    if (error) {
        throw new BadRequestError(`Failed to create court: ${error.message}`);
    }

    return court;
}

export async function getClubCourtsWithAccess(clubId: string): Promise<Court[]> {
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

interface SetOpenHoursWithAccessParams {
    clubId: string;
    hours: Array<{
        weekday: number;
        open_time: string;
        close_time: string;
    }>;
}

export async function setClubOpenHoursWithAccess(params: SetOpenHoursWithAccessParams): Promise<ClubOpenHours[]> {
    await supabase
        .from('club_open_hours')
        .delete()
        .eq('club_id', params.clubId);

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

    return hours || [];
}

export async function getClubOpenHoursWithAccess(clubId: string): Promise<ClubOpenHours[]> {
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

interface CreatePricingRuleWithAccessParams {
    clubId: string;
    courtId?: string;
    weekday?: number;
    start_time: string;
    end_time: string;
    price_total: number;
    currency: string;
}

export async function createPricingRuleWithAccess(params: CreatePricingRuleWithAccessParams): Promise<PricingRule> {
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

    return rule;
}

export async function getClubPricingRulesWithAccess(clubId: string): Promise<PricingRule[]> {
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

interface BulkReplacePricingRulesParams {
    clubId: string;
    userId: string;
    rules: Array<{
        court_id?: string;
        weekday?: number;
        start_time: string;
        end_time: string;
        price_total: number;
        currency: string;
    }>;
}

export async function bulkReplacePricingRules(params: BulkReplacePricingRulesParams): Promise<PricingRule[]> {
    const { clubId, userId, rules } = params;

    // Call the PostgreSQL function for atomic replace
    const { data, error } = await supabase.rpc('replace_club_pricing_rules', {
        p_club_id: clubId,
        p_rules: rules
    });

    if (error) {
        // PostgreSQL function throws descriptive errors for court validation
        throw new BadRequestError(`Failed to replace pricing rules: ${error.message}`);
    }

    // Log the bulk operation
    await createAuditLog({
        actor_user_id: userId,
        action: 'PRICING_RULES_BULK_REPLACED',
        entity_type: 'club',
        entity_id: clubId,
        metadata: { rules_count: rules.length }
    });

    return data || [];
}

export async function getClubDashboardStats(clubId: string, includeRevenue: boolean = false, period: string = 'month') {
    const now = new Date();

    // Calculate period boundaries based on selected period
    let periodStartTs: number;
    let periodEndTs: number;
    let prevPeriodStartTs: number;
    let prevPeriodEndTs: number;
    let chartDays: number;

    // Common: today boundaries
    const todayStartTs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todayEndTs = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();

    // Start of week (Monday)
    const dayOfWeek = now.getDay();
    const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const weekStartTs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset).getTime();

    switch (period) {
        case 'today':
            periodStartTs = todayStartTs;
            periodEndTs = todayEndTs;
            // Previous period = yesterday
            prevPeriodStartTs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
            prevPeriodEndTs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999).getTime();
            chartDays = 1;
            break;
        case 'week':
            periodStartTs = weekStartTs;
            periodEndTs = todayEndTs;
            // Previous period = last week (same weekday range)
            prevPeriodStartTs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset - 7).getTime();
            prevPeriodEndTs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7, 23, 59, 59, 999).getTime();
            chartDays = 7;
            break;
        case 'year':
            periodStartTs = new Date(now.getFullYear(), 0, 1).getTime();
            periodEndTs = todayEndTs;
            // Previous period = last year same range
            prevPeriodStartTs = new Date(now.getFullYear() - 1, 0, 1).getTime();
            prevPeriodEndTs = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
            chartDays = 30; // Show last 30 days in chart even for year view
            break;
        case 'month':
        default:
            periodStartTs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
            periodEndTs = todayEndTs;
            // Previous period = last month
            prevPeriodStartTs = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
            prevPeriodEndTs = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime();
            chartDays = 14;
            break;
    }

    const periodStart = new Date(periodStartTs).toISOString();
    const periodEnd = new Date(periodEndTs).toISOString();
    const prevPeriodStart = new Date(prevPeriodStartTs).toISOString();
    const prevPeriodEnd = new Date(prevPeriodEndTs).toISOString();

    // Fetch bookings for the selected period (include end_at for duration calculation)
    const { data: periodBookings, error } = await supabase
        .from('bookings')
        .select('id, status, start_at, end_at, court_id, price_total, currency, type, courts!inner(id, name)')
        .eq('club_id', clubId)
        .gte('start_at', periodStart)
        .lte('start_at', periodEnd)
        .in('status', ['CONFIRMED', 'PENDING_PAYMENT']);

    if (error) {
        logger.error('Failed to fetch dashboard stats', { clubId, error: error.message });
        return {
            bookings_today: 0, bookings_week: 0, bookings_month: 0,
            utilization_today: 0, most_popular_court: null, peak_time: null,
        };
    }

    const bookings = periodBookings || [];

    // Filter for today's bookings (always needed for utilization)
    const bookingsToday = bookings.filter(b => {
        const ts = new Date(b.start_at).getTime();
        return ts >= todayStartTs && ts <= todayEndTs;
    });

    // Court popularity (within selected period)
    const courtCounts: Record<string, { name: string; count: number }> = {};
    for (const b of bookings) {
        const court = b.courts as any;
        const courtId = court?.id || b.court_id;
        const courtName = court?.name || 'Unknown';
        if (!courtCounts[courtId]) courtCounts[courtId] = { name: courtName, count: 0 };
        courtCounts[courtId].count++;
    }
    const mostPopular = Object.values(courtCounts).sort((a, b) => b.count - a.count)[0] || null;

    // Peak time (most common hour in selected period)
    const hourCounts: Record<number, number> = {};
    for (const b of bookings) {
        const hour = new Date(b.start_at).getHours();
        hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    }
    const peakHour = Object.entries(hourCounts).sort(([, a], [, b]) => b - a)[0];
    const peakTime = peakHour ? `${peakHour[0].padStart(2, '0')}:00` : null;

    // Utilization: bookings in period / (active courts * operating hours * days in period)
    const { count: activeCourts } = await supabase
        .from('courts')
        .select('*', { count: 'exact', head: true })
        .eq('club_id', clubId)
        .eq('is_active', true);

    // Get all operating hours to calculate average slots per day
    const { data: allHours } = await supabase
        .from('club_open_hours')
        .select('weekday, open_time, close_time')
        .eq('club_id', clubId);

    let utilization = 0;
    if (activeCourts && activeCourts > 0 && allHours && allHours.length > 0) {
        // Calculate days elapsed in period
        const periodStartDate = new Date(periodStartTs);
        const periodEndDate = new Date(periodEndTs);
        const msPerDay = 24 * 60 * 60 * 1000;
        const daysInPeriod = Math.max(1, Math.ceil((periodEndDate.getTime() - periodStartDate.getTime()) / msPerDay) + 1);

        // Calculate total possible hours in the period
        // For each day in the period, find the operating hours for that weekday
        let totalPossibleHours = 0;
        for (let d = 0; d < daysInPeriod; d++) {
            const dayDate = new Date(periodStartTs + d * msPerDay);
            const weekday = dayDate.getDay();
            const dayHours = allHours.find(h => h.weekday === weekday);
            if (dayHours) {
                const openHour = parseInt(dayHours.open_time.substring(0, 2));
                const closeHour = parseInt(dayHours.close_time.substring(0, 2));
                totalPossibleHours += activeCourts * Math.max(0, closeHour - openHour);
            }
        }

        // Calculate actual hours booked (60min = 1hr, 90min = 1.5hr, 120min = 2hr)
        let totalBookedHours = 0;
        for (const b of bookings) {
            const startMs = new Date(b.start_at).getTime();
            const endMs = new Date(b.end_at).getTime();
            const durationHours = (endMs - startMs) / (1000 * 60 * 60);
            totalBookedHours += durationHours;
        }

        if (totalPossibleHours > 0) {
            const rawUtilization = (totalBookedHours / totalPossibleHours) * 100;
            // Round down to 0 if less than 1%
            utilization = rawUtilization < 1 ? 0 : Math.round(rawUtilization);
        }
    }

    // Base stats (available to all) - using period-filtered data
    const baseStats = {
        bookings_today: bookings.length, // This is now "bookings in period"
        bookings_week: bookings.length,  // Same value for consistency
        bookings_month: bookings.length, // Same value for consistency
        utilization_today: utilization,
        most_popular_court: mostPopular,
        peak_time: peakTime,
    };

    // If not including revenue, return base stats
    if (!includeRevenue) {
        return baseStats;
    }

    // Calculate revenue for the selected period (confirmed bookings only)
    const revenuePeriod = bookings
        .filter(b => b.status === 'CONFIRMED')
        .reduce((sum, b) => sum + (b.price_total || 0), 0);

    // Get previous period revenue for comparison
    const { data: prevPeriodBookings } = await supabase
        .from('bookings')
        .select('price_total')
        .eq('club_id', clubId)
        .eq('status', 'CONFIRMED')
        .gte('start_at', prevPeriodStart)
        .lte('start_at', prevPeriodEnd);

    const revenuePrevPeriod = (prevPeriodBookings || []).reduce((sum, b) => sum + (b.price_total || 0), 0);

    // Calculate percentage change
    let revenueChangePercent = 0;
    if (revenuePrevPeriod > 0) {
        revenueChangePercent = Math.round(((revenuePeriod - revenuePrevPeriod) / revenuePrevPeriod) * 100);
    } else if (revenuePeriod > 0) {
        revenueChangePercent = 100;
    }

    // Get upcoming bookings (next 5)
    const { data: upcomingBookings } = await supabase
        .from('bookings')
        .select(`
            id, start_at, end_at, type, status,
            courts!inner(id, name),
            users(id, first_name, last_name),
            club_guests(id, name)
        `)
        .eq('club_id', clubId)
        .in('status', ['CONFIRMED', 'PENDING_PAYMENT'])
        .gt('start_at', now.toISOString())
        .order('start_at', { ascending: true })
        .limit(5);

    const upcoming = (upcomingBookings || []).map(b => ({
        id: b.id,
        start_at: b.start_at,
        end_at: b.end_at,
        type: b.type,
        court_name: (b.courts as any)?.name || 'Unknown',
        customer_name: b.users
            ? `${(b.users as any).first_name} ${(b.users as any).last_name}`
            : (b.club_guests as any)?.name || 'Guest',
    }));

    // Get online vs walk-in breakdown for selected period
    const onlineBookings = bookings.filter(b => b.type === 'PRIVATE' || b.type === 'PUBLIC_EVENT');
    const manualBookings = bookings.filter(b => b.type === 'MANUAL');

    // Daily breakdown for chart (based on period)
    const dailyBreakdown: Array<{ date: string; revenue: number; bookings: number }> = [];
    for (let i = chartDays - 1; i >= 0; i--) {
        const dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const dayStartTs = dayDate.getTime();
        const dayEndTs = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), 23, 59, 59, 999).getTime();

        const dayBookings = bookings.filter(b => {
            const ts = new Date(b.start_at).getTime();
            return ts >= dayStartTs && ts <= dayEndTs && b.status === 'CONFIRMED';
        });

        dailyBreakdown.push({
            date: dayDate.toISOString().split('T')[0],
            revenue: dayBookings.reduce((sum, b) => sum + (b.price_total || 0), 0),
            bookings: dayBookings.length,
        });
    }

    // Weekday breakdown (bookings by day of week for selected period)
    const weekdayBreakdown: Array<{ weekday: number; revenue: number; bookings: number }> = [];
    for (let wd = 0; wd < 7; wd++) {
        const wdBookings = bookings.filter(b => {
            const d = new Date(b.start_at);
            return d.getDay() === wd && b.status === 'CONFIRMED';
        });
        weekdayBreakdown.push({
            weekday: wd,
            revenue: wdBookings.reduce((sum, b) => sum + (b.price_total || 0), 0),
            bookings: wdBookings.length,
        });
    }

    // Hourly breakdown (peak hours analysis for selected period)
    const hourlyBreakdown: Array<{ hour: number; revenue: number; bookings: number }> = [];
    for (let h = 0; h < 24; h++) {
        const hBookings = bookings.filter(b => {
            const d = new Date(b.start_at);
            return d.getHours() === h && b.status === 'CONFIRMED';
        });
        if (hBookings.length > 0) {
            hourlyBreakdown.push({
                hour: h,
                revenue: hBookings.reduce((sum, b) => sum + (b.price_total || 0), 0),
                bookings: hBookings.length,
            });
        }
    }

    return {
        ...baseStats,
        // Revenue data (owner only)
        revenue_today: revenuePeriod,
        revenue_month: revenuePeriod,
        revenue_change_percent: revenueChangePercent,
        currency: bookings[0]?.currency || 'EUR',
        // Booking type breakdown
        online_bookings: onlineBookings.length,
        walkin_bookings: manualBookings.length,
        // Upcoming bookings
        upcoming_bookings: upcoming,
        // Chart data
        daily_breakdown: dailyBreakdown,
        weekday_breakdown: weekdayBreakdown,
        hourly_breakdown: hourlyBreakdown,
    };
}

export async function getClubBookingsWithAccess(
    clubId: string,
    options: { from?: string; to?: string; status?: string } = {}
): Promise<BookingWithDetails[]> {
    let query = supabase
        .from('bookings')
        .select(`
            id, type, status, start_at, end_at, price_total, currency, created_at,
            players_count, checked_in_at, reminder_sent_at, series_id,
            courts!inner(id, name),
            users(id, first_name, last_name),
            club_guests(id, name, phone),
            events(id, status, slots_filled, slots_total),
            booking_players(status, seat_number, guest:club_guests!booking_players_guest_id_fkey(name)),
            recurring_booking_series(label)
        `)
        .eq('club_id', clubId)
        .order('start_at', { ascending: false });

    if (options.from) {
        query = query.gte('start_at', options.from);
    }
    if (options.to) {
        // If 'to' is a bare date (YYYY-MM-DD), append end-of-day so bookings
        // later in the day are included (PostgreSQL casts bare dates to midnight)
        const toValue = options.to.includes('T') ? options.to : `${options.to}T23:59:59.999Z`;
        query = query.lte('start_at', toValue);
    }
    if (options.status) {
        query = query.eq('status', options.status);
    }

    const { data: bookings, error } = await query;

    if (error) {
        throw new BadRequestError(`Failed to fetch bookings: ${error.message}`);
    }

    return (bookings || []).map((b: any) => {
        const event = Array.isArray(b.events) ? b.events[0] : b.events;
        return {
            id: b.id,
            type: b.type,
            status: b.status,
            start_at: b.start_at,
            end_at: b.end_at,
            price_total: b.price_total,
            currency: b.currency,
            created_at: b.created_at,
            players_count: b.players_count,
            checked_in_at: b.checked_in_at,
            reminder_sent_at: b.reminder_sent_at,
            court: { id: b.courts.id, name: b.courts.name },
            user: b.users ? { id: b.users.id, first_name: b.users.first_name, last_name: b.users.last_name } : null,
            guest: b.club_guests ? { id: b.club_guests.id, name: b.club_guests.name, phone: b.club_guests.phone } : null,
            event_id: event?.id || undefined,
            series_id: b.series_id || undefined,
            series_label: b.recurring_booking_series?.label || undefined,
            // TODO: uncomment after running migration 024_booking_notes.sql
            // notes: b.notes || undefined,
            filled_count: Array.isArray(b.booking_players)
                ? b.booking_players.length
                : undefined,
            roster_names: Array.isArray(b.booking_players)
                ? b.booking_players
                    .filter((p: any) => p.status === 'filled' && p.guest?.name)
                    .sort((a: any, b: any) => a.seat_number - b.seat_number)
                    .map((p: any) => p.guest.name)
                : undefined,
        };
    });
}

interface CreateManualBookingWithAccessParams {
    clubId: string;
    courtId: string;
    startAt: string;
    durationMinutes: number;
    guestId?: string;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    notes?: string;
    playersCount?: number;
    additionalPlayers?: Array<{ name: string; phone: string }>;
}

export async function createManualBookingWithAccess(params: CreateManualBookingWithAccessParams): Promise<ManualBookingResult> {
    // Verify court belongs to club
    const { data: court, error: courtError } = await supabase
        .from('courts')
        .select('*')
        .eq('id', params.courtId)
        .eq('club_id', params.clubId)
        .eq('is_active', true)
        .single();

    if (courtError || !court) {
        throw new NotFoundError('Court not found or does not belong to this club');
    }

    const startTime = new Date(params.startAt);
    const endTime = new Date(startTime.getTime() + params.durationMinutes * 60 * 1000);

    if (isNaN(startTime.getTime())) {
        throw new BadRequestError('Invalid start time');
    }

    // Resolve guest: use guest_id if provided, otherwise find-or-create by phone
    let guest: ClubGuest;

    if (params.guestId) {
        const { data: existingGuest, error: guestErr } = await supabase
            .from('club_guests')
            .select('*')
            .eq('id', params.guestId)
            .eq('club_id', params.clubId)
            .single();

        if (guestErr || !existingGuest) {
            throw new NotFoundError('Guest not found');
        }
        guest = existingGuest;
    } else if (params.customerPhone) {
        const normalizedPhone = params.customerPhone.replace(/\s+/g, '');

        const { data: existingGuest } = await supabase
            .from('club_guests')
            .select('*')
            .eq('club_id', params.clubId)
            .eq('phone', normalizedPhone)
            .single();

        if (existingGuest) {
            guest = existingGuest;
            if (params.customerName && existingGuest.name !== params.customerName) {
                await supabase
                    .from('club_guests')
                    .update({ name: params.customerName, email: params.customerEmail || existingGuest.email })
                    .eq('id', existingGuest.id);
            }
        } else {
            const { data: newGuest, error: guestError } = await supabase
                .from('club_guests')
                .insert({
                    club_id: params.clubId,
                    name: params.customerName || 'Unknown',
                    phone: normalizedPhone,
                    email: params.customerEmail || null,
                    notes: params.notes || null
                })
                .select()
                .single();

            if (guestError || !newGuest) {
                throw new BadRequestError(`Failed to create guest: ${guestError?.message}`);
            }
            guest = newGuest;
        }
    } else {
        throw new BadRequestError('Either guest_id or customer_phone is required');
    }

    // Check for overlapping slots on this court
    const { data: overlappingSlots } = await supabase
        .from('court_slots')
        .select('*, bookings!court_slots_booking_id_fkey(status)')
        .eq('court_id', params.courtId)
        .lt('start_at', endTime.toISOString())
        .gt('end_at', startTime.toISOString());

    // Filter out slots whose bookings are cancelled/expired/refunded (those are reclaimable)
    const blockingSlots = (overlappingSlots || []).filter(s => {
        if (s.status === 'AVAILABLE') return false;
        // If slot is BOOKED but booking is cancelled/expired, it's not blocking
        const booking = (s as any).bookings;
        if (booking && ['CANCELLED', 'EXPIRED', 'REFUNDED'].includes(booking.status)) return false;
        return true;
    });

    if (blockingSlots.length > 0) {
        throw new ConflictError('This time slot is not available');
    }

    // Check for exact start_at match to reuse existing slot
    const { data: existingSlot } = await supabase
        .from('court_slots')
        .select('*')
        .eq('court_id', params.courtId)
        .eq('start_at', startTime.toISOString())
        .single();

    let slot: any;

    if (existingSlot) {
        // Reset slot to AVAILABLE if it was from a cancelled booking
        if (existingSlot.status !== 'AVAILABLE') {
            await supabase
                .from('court_slots')
                .update({ status: 'AVAILABLE', booking_id: null })
                .eq('id', existingSlot.id);
        }
        slot = existingSlot;
    } else {
        const { data: newSlot, error: slotError } = await supabase
            .from('court_slots')
            .insert({
                court_id: params.courtId,
                start_at: startTime.toISOString(),
                end_at: endTime.toISOString(),
                status: 'AVAILABLE'
            })
            .select()
            .single();

        if (slotError || !newSlot) {
            throw new BadRequestError(`Failed to create slot: ${slotError?.message}`);
        }
        slot = newSlot;
    }

    let priceTotal = 0;
    let currency = 'EUR';
    try {
        const price = await calculateSlotPrice(params.clubId, params.courtId, startTime, params.durationMinutes);
        priceTotal = price.amount;
        currency = price.currency;
    } catch {
        logger.warn(`No pricing rule found for manual booking at club ${params.clubId}`);
    }

    const { data: booking, error: bookingError } = await supabase
        .from('bookings')
        .insert({
            type: 'MANUAL',
            user_id: null,
            guest_id: guest.id,
            club_id: params.clubId,
            court_id: params.courtId,
            slot_id: slot.id,
            start_at: startTime.toISOString(),
            end_at: endTime.toISOString(),
            status: 'CONFIRMED',
            price_total: priceTotal,
            currency: currency,
            players_count: params.playersCount ?? 4,
            // TODO: uncomment after running migration 024_booking_notes.sql
            // notes: params.notes || null,
        })
        .select()
        .single();

    if (bookingError || !booking) {
        throw new BadRequestError(`Failed to create booking: ${bookingError?.message}`);
    }

    await supabase
        .from('court_slots')
        .update({
            status: 'BOOKED',
            booking_id: booking.id
        })
        .eq('id', slot.id);

    // Ensure booker guest is marked as a player
    if (!guest.is_player) {
        await supabase
            .from('club_guests')
            .update({ is_player: true })
            .eq('id', guest.id);
    }

    // Auto-create booking_players rows
    const playersCount = params.playersCount ?? 4;
    const playerRows: Array<{
        booking_id: string;
        guest_id: string | null;
        seat_number: number;
        status: 'filled' | 'reserved';
        reserved_by: string | null;
    }> = [];

    // Seat 1 = the booker (filled)
    playerRows.push({
        booking_id: booking.id,
        guest_id: guest.id,
        seat_number: 1,
        status: 'filled',
        reserved_by: guest.id,
    });

    // Resolve additional players (find or create guests by phone)
    const resolvedAdditional: Array<{ id: string; name: string }> = [];
    if (params.additionalPlayers?.length) {
        for (const ap of params.additionalPlayers) {
            const normalizedPhone = ap.phone.replace(/\s+/g, '');
            const { data: existing } = await supabase
                .from('club_guests')
                .select('id, name')
                .eq('club_id', params.clubId)
                .eq('phone', normalizedPhone)
                .single();

            if (existing) {
                resolvedAdditional.push({ id: existing.id, name: existing.name });
            } else {
                const { data: created } = await supabase
                    .from('club_guests')
                    .insert({
                        club_id: params.clubId,
                        name: ap.name,
                        phone: normalizedPhone,
                        is_player: true,
                    })
                    .select('id, name')
                    .single();
                if (created) {
                    resolvedAdditional.push({ id: created.id, name: created.name });
                }
            }
        }
    }

    // Seats 2..N = fill with additional players if available, otherwise reserved by booker
    for (let i = 2; i <= playersCount; i++) {
        const additionalIdx = i - 2;
        const additionalGuest = resolvedAdditional[additionalIdx];
        if (additionalGuest) {
            playerRows.push({
                booking_id: booking.id,
                guest_id: additionalGuest.id,
                seat_number: i,
                status: 'filled',
                reserved_by: guest.id,
            });
        } else {
            playerRows.push({
                booking_id: booking.id,
                guest_id: null,
                seat_number: i,
                status: 'reserved',
                reserved_by: guest.id,
            });
        }
    }

    await supabase.from('booking_players').insert(playerRows);

    logger.info(`Manual booking created: ${booking.id} for guest ${guest.id} with ${resolvedAdditional.length} additional players`);

    return { booking, guest, slot };
}

export async function getClubRevenueWithAccess(
    clubId: string,
    options: { from?: string; to?: string; detailed?: boolean } = {}
): Promise<RevenueStats | DetailedRevenueStats> {
    let query = supabase
        .from('bookings')
        .select('status, price_total, currency, type, start_at')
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
        scheduled_revenue: 0,
        scheduled_bookings: 0,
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

    // Query future confirmed bookings for scheduled revenue
    const { data: futureBookings } = await supabase
        .from('bookings')
        .select('price_total')
        .eq('club_id', clubId)
        .eq('status', 'CONFIRMED')
        .gt('start_at', new Date().toISOString());

    if (futureBookings) {
        stats.scheduled_bookings = futureBookings.length;
        stats.scheduled_revenue = futureBookings.reduce((sum, b) => sum + b.price_total, 0);
    }

    // Return basic stats if detailed not requested
    if (!options.detailed) {
        return stats;
    }

    // Calculate detailed stats
    const detailedStats: DetailedRevenueStats = {
        ...stats,
        revenue_by_type: { online: 0, manual: 0 },
        bookings_by_type: { online: 0, manual: 0 },
        previous_period: null,
        daily_breakdown: [],
        hourly_breakdown: [],
        weekday_breakdown: []
    };

    // Maps for aggregation
    const dailyMap = new Map<string, { revenue: number; bookings: number }>();
    const hourlyMap = new Map<number, { revenue: number; bookings: number }>();
    const weekdayMap = new Map<number, { revenue: number; bookings: number }>();

    // Initialize hourly (0-23) and weekday (0-6) maps
    for (let h = 0; h < 24; h++) {
        hourlyMap.set(h, { revenue: 0, bookings: 0 });
    }
    for (let d = 0; d < 7; d++) {
        weekdayMap.set(d, { revenue: 0, bookings: 0 });
    }

    for (const booking of bookings || []) {
        if (booking.status !== 'CONFIRMED') continue;

        const isManual = booking.type === 'MANUAL';
        const revenue = booking.price_total;

        // By type
        if (isManual) {
            detailedStats.revenue_by_type.manual += revenue;
            detailedStats.bookings_by_type.manual++;
        } else {
            detailedStats.revenue_by_type.online += revenue;
            detailedStats.bookings_by_type.online++;
        }

        // Parse date for breakdowns
        const startDate = new Date(booking.start_at);
        const dateStr = startDate.toISOString().split('T')[0];
        const hour = startDate.getUTCHours();
        const weekday = startDate.getUTCDay();

        // Daily
        const dailyEntry = dailyMap.get(dateStr) || { revenue: 0, bookings: 0 };
        dailyEntry.revenue += revenue;
        dailyEntry.bookings++;
        dailyMap.set(dateStr, dailyEntry);

        // Hourly
        const hourlyEntry = hourlyMap.get(hour)!;
        hourlyEntry.revenue += revenue;
        hourlyEntry.bookings++;

        // Weekday
        const weekdayEntry = weekdayMap.get(weekday)!;
        weekdayEntry.revenue += revenue;
        weekdayEntry.bookings++;
    }

    // Convert maps to arrays
    detailedStats.daily_breakdown = Array.from(dailyMap.entries())
        .map(([date, data]) => ({ date, ...data }))
        .sort((a, b) => a.date.localeCompare(b.date));

    detailedStats.hourly_breakdown = Array.from(hourlyMap.entries())
        .map(([hour, data]) => ({ hour, ...data }))
        .sort((a, b) => a.hour - b.hour);

    detailedStats.weekday_breakdown = Array.from(weekdayMap.entries())
        .map(([weekday, data]) => ({ weekday, ...data }))
        .sort((a, b) => a.weekday - b.weekday);

    // Calculate previous period for comparison
    if (options.from && options.to) {
        const fromDate = new Date(options.from);
        const toDate = new Date(options.to);
        const periodMs = toDate.getTime() - fromDate.getTime();
        const prevFrom = new Date(fromDate.getTime() - periodMs).toISOString();
        const prevTo = new Date(fromDate.getTime() - 1).toISOString();

        const { data: prevBookings } = await supabase
            .from('bookings')
            .select('status, price_total')
            .eq('club_id', clubId)
            .gte('start_at', prevFrom)
            .lte('start_at', prevTo);

        if (prevBookings && prevBookings.length > 0) {
            detailedStats.previous_period = {
                total_revenue: 0,
                total_bookings: 0
            };
            for (const booking of prevBookings) {
                detailedStats.previous_period.total_bookings++;
                if (booking.status === 'CONFIRMED') {
                    detailedStats.previous_period.total_revenue += booking.price_total;
                }
            }
        }
    }

    return detailedStats;
}

export async function getClubPayoutsWithAccess(clubId: string): Promise<any[]> {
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

// ============================================
// Staff Management
// ============================================

interface StaffWithUser extends ClubStaff {
    user?: {
        id: string;
        first_name: string;
        last_name: string;
        email: string | null;
    };
}

export async function getClubStaff(clubId: string): Promise<StaffWithUser[]> {
    const { data: staff, error } = await supabase
        .from('club_staff')
        .select(`
            *,
            users!user_id(id, first_name, last_name, email)
        `)
        .eq('club_id', clubId)
        .order('created_at', { ascending: false });

    if (error) {
        throw new BadRequestError(`Failed to fetch staff: ${error.message}`);
    }

    return (staff || []).map((s: any) => ({
        ...s,
        user: s.users ? {
            id: s.users.id,
            first_name: s.users.first_name,
            last_name: s.users.last_name,
            email: s.users.email
        } : undefined
    }));
}

interface InviteStaffParams {
    clubId: string;
    userId: string;
    invitedByUserId: string;
}

export async function inviteStaff(params: InviteStaffParams): Promise<ClubStaff> {
    // Check if user exists
    const { data: user, error: userError } = await supabase
        .from('users')
        .select('id, role')
        .eq('id', params.userId)
        .is('deleted_at', null)
        .single();

    if (userError || !user) {
        throw new NotFoundError('User not found');
    }

    // Check if already staff
    const { data: existingStaff } = await supabase
        .from('club_staff')
        .select('id')
        .eq('club_id', params.clubId)
        .eq('user_id', params.userId)
        .single();

    if (existingStaff) {
        throw new ConflictError('User is already a staff member of this club');
    }

    // Check if user is the club owner
    const { data: club } = await supabase
        .from('clubs')
        .select('owner_user_id')
        .eq('id', params.clubId)
        .single();

    if (club && club.owner_user_id === params.userId) {
        throw new BadRequestError('Cannot add club owner as staff');
    }

    const { data: staff, error } = await supabase
        .from('club_staff')
        .insert({
            club_id: params.clubId,
            user_id: params.userId,
            invited_by_user_id: params.invitedByUserId
        })
        .select()
        .single();

    if (error) {
        throw new BadRequestError(`Failed to invite staff: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: params.invitedByUserId,
        action: 'STAFF_INVITED',
        entity_type: 'club_staff',
        entity_id: staff.id,
        metadata: { club_id: params.clubId, user_id: params.userId }
    });

    logger.info(`Staff invited: ${params.userId} to club ${params.clubId} by ${params.invitedByUserId}`);

    return staff;
}

export async function removeStaff(clubId: string, staffId: string): Promise<void> {
    const { data: staff, error: fetchError } = await supabase
        .from('club_staff')
        .select('*')
        .eq('id', staffId)
        .eq('club_id', clubId)
        .single();

    if (fetchError || !staff) {
        throw new NotFoundError('Staff member not found');
    }

    const { error } = await supabase
        .from('club_staff')
        .delete()
        .eq('id', staffId);

    if (error) {
        throw new BadRequestError(`Failed to remove staff: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: null,
        action: 'STAFF_REMOVED',
        entity_type: 'club_staff',
        entity_id: staffId,
        metadata: { club_id: clubId, user_id: staff.user_id }
    });

    logger.info(`Staff removed: ${staff.user_id} from club ${clubId}`);
}

// ============================================
// Staff Invites (Token-Based)
// ============================================

const STAFF_INVITE_EXPIRY_DAYS = 7;

interface CreateStaffInviteParams {
    clubId: string;
    email: string;
    invitedByUserId: string;
}

interface StaffInviteWithInviter extends StaffInvite {
    invited_by?: {
        id: string;
        first_name: string;
        last_name: string;
    };
}

/**
 * Create a staff invite with email and token
 */
export async function createStaffInvite(params: CreateStaffInviteParams): Promise<{ invite: StaffInvite; invite_url: string }> {
    const { clubId, email, invitedByUserId } = params;
    const normalizedEmail = email.toLowerCase().trim();

    // Check if email already has a pending invite for this club
    const { data: existingInvite } = await supabase
        .from('staff_invites')
        .select('id')
        .eq('club_id', clubId)
        .ilike('invited_email', normalizedEmail)
        .is('accepted_at', null)
        .single();

    if (existingInvite) {
        throw new ConflictError('An invite is already pending for this email');
    }

    // Check if this email is already staff at this club
    const { data: existingStaff } = await supabase
        .from('club_staff')
        .select('id, users!inner(email)')
        .eq('club_id', clubId)
        .single();

    // Check via users table join
    const { data: userWithEmail } = await supabase
        .from('users')
        .select('id')
        .ilike('email', normalizedEmail)
        .is('deleted_at', null)
        .single();

    if (userWithEmail) {
        const { data: alreadyStaff } = await supabase
            .from('club_staff')
            .select('id')
            .eq('club_id', clubId)
            .eq('user_id', userWithEmail.id)
            .single();

        if (alreadyStaff) {
            throw new ConflictError('This user is already staff at this club');
        }

        // Check if they're the owner
        const { data: club } = await supabase
            .from('clubs')
            .select('owner_user_id')
            .eq('id', clubId)
            .single();

        if (club?.owner_user_id === userWithEmail.id) {
            throw new BadRequestError('Cannot invite the club owner as staff');
        }
    }

    // Generate token and expiry
    const inviteToken = randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + STAFF_INVITE_EXPIRY_DAYS);

    // Create invite
    const { data: invite, error } = await supabase
        .from('staff_invites')
        .insert({
            club_id: clubId,
            invited_email: normalizedEmail,
            invite_token: inviteToken,
            invite_token_expires_at: expiresAt.toISOString(),
            invited_by_user_id: invitedByUserId,
        })
        .select()
        .single();

    if (error || !invite) {
        throw new BadRequestError(`Failed to create staff invite: ${error?.message}`);
    }

    await createAuditLog({
        actor_user_id: invitedByUserId,
        action: 'STAFF_INVITE_CREATED',
        entity_type: 'staff_invite',
        entity_id: invite.id,
        metadata: { club_id: clubId, invited_email: normalizedEmail }
    });

    const baseUrl = process.env.ADMIN_PANEL_URL || 'http://localhost:5173';
    const inviteUrl = `${baseUrl}/staff-invite/${inviteToken}`;

    // Get club name and inviter name for email
    const { data: club } = await supabase
        .from('clubs')
        .select('name')
        .eq('id', clubId)
        .single();

    const { data: inviter } = await supabase
        .from('users')
        .select('first_name, last_name')
        .eq('id', invitedByUserId)
        .single();

    const clubName = club?.name || 'Unknown Club';
    const inviterName = inviter ? `${inviter.first_name} ${inviter.last_name}`.trim() : 'A club owner';

    // Send invite email (non-blocking)
    sendStaffInviteEmail({
        to: normalizedEmail,
        clubName,
        inviterName,
        inviteUrl,
        expiresInDays: STAFF_INVITE_EXPIRY_DAYS
    }).catch(err => {
        logger.error('Failed to send staff invite email', { error: err, email: normalizedEmail });
    });

    logger.info(`Staff invite created for ${normalizedEmail} to club ${clubId}`);

    return { invite, invite_url: inviteUrl };
}

/**
 * Get pending staff invites for a club
 */
export async function getStaffInvites(clubId: string): Promise<StaffInviteWithInviter[]> {
    const { data: invites, error } = await supabase
        .from('staff_invites')
        .select(`
            *,
            invited_by:users!staff_invites_invited_by_user_id_fkey(id, first_name, last_name)
        `)
        .eq('club_id', clubId)
        .is('accepted_at', null)
        .order('created_at', { ascending: false });

    if (error) {
        throw new BadRequestError(`Failed to fetch staff invites: ${error.message}`);
    }

    return invites || [];
}

/**
 * Cancel a pending staff invite
 */
export async function cancelStaffInvite(clubId: string, inviteId: string): Promise<void> {
    const { data: invite, error: fetchError } = await supabase
        .from('staff_invites')
        .select('*')
        .eq('id', inviteId)
        .eq('club_id', clubId)
        .is('accepted_at', null)
        .single();

    if (fetchError || !invite) {
        throw new NotFoundError('Pending invite not found');
    }

    const { error } = await supabase
        .from('staff_invites')
        .delete()
        .eq('id', inviteId);

    if (error) {
        throw new BadRequestError(`Failed to cancel invite: ${error.message}`);
    }

    await createAuditLog({
        actor_user_id: null,
        action: 'STAFF_INVITE_CANCELLED',
        entity_type: 'staff_invite',
        entity_id: inviteId,
        metadata: { club_id: clubId, invited_email: invite.invited_email }
    });

    logger.info(`Staff invite cancelled: ${invite.invited_email} for club ${clubId}`);
}

/**
 * Resend a staff invite (generates new token)
 */
export async function resendStaffInvite(clubId: string, inviteId: string): Promise<{ invite: StaffInvite; invite_url: string }> {
    const { data: existingInvite, error: fetchError } = await supabase
        .from('staff_invites')
        .select('*')
        .eq('id', inviteId)
        .eq('club_id', clubId)
        .is('accepted_at', null)
        .single();

    if (fetchError || !existingInvite) {
        throw new NotFoundError('Pending invite not found');
    }

    // Generate new token
    const newToken = randomUUID();
    const newExpiry = new Date();
    newExpiry.setDate(newExpiry.getDate() + STAFF_INVITE_EXPIRY_DAYS);

    const { data: invite, error } = await supabase
        .from('staff_invites')
        .update({
            invite_token: newToken,
            invite_token_expires_at: newExpiry.toISOString(),
        })
        .eq('id', inviteId)
        .select()
        .single();

    if (error || !invite) {
        throw new BadRequestError(`Failed to resend invite: ${error?.message}`);
    }

    await createAuditLog({
        actor_user_id: null,
        action: 'STAFF_INVITE_RESENT',
        entity_type: 'staff_invite',
        entity_id: inviteId,
        metadata: { club_id: clubId, invited_email: invite.invited_email }
    });

    const baseUrl = process.env.ADMIN_PANEL_URL || 'http://localhost:5173';
    const inviteUrl = `${baseUrl}/staff-invite/${newToken}`;

    // Get club name for email
    const { data: club } = await supabase
        .from('clubs')
        .select('name')
        .eq('id', clubId)
        .single();

    const clubName = club?.name || 'Unknown Club';

    // Send invite email (non-blocking)
    sendStaffInviteEmail({
        to: invite.invited_email,
        clubName,
        inviterName: 'The club owner',
        inviteUrl,
        expiresInDays: STAFF_INVITE_EXPIRY_DAYS
    }).catch(err => {
        logger.error('Failed to send staff invite email on resend', { error: err, email: invite.invited_email });
    });

    logger.info(`Staff invite resent for ${invite.invited_email} to club ${clubId}`);

    return { invite, invite_url: inviteUrl };
}

/**
 * Validate a staff invite token (public endpoint)
 */
export async function validateStaffInviteToken(token: string): Promise<{
    valid: boolean;
    expired?: boolean;
    club?: { id: string; name: string; city: string; country: string };
    invited_email?: string;
}> {
    const { data: invite } = await supabase
        .from('staff_invites')
        .select(`
            *,
            club:clubs(id, name, city, country)
        `)
        .eq('invite_token', token)
        .single();

    if (!invite) {
        return { valid: false };
    }

    // Already accepted
    if (invite.accepted_at) {
        return { valid: false };
    }

    // Check expiry
    const expiresAt = new Date(invite.invite_token_expires_at);
    if (expiresAt < new Date()) {
        return {
            valid: false,
            expired: true,
            club: invite.club,
            invited_email: invite.invited_email,
        };
    }

    return {
        valid: true,
        club: invite.club,
        invited_email: invite.invited_email,
    };
}

interface AcceptStaffInviteParams {
    token: string;
    password?: string;
    first_name?: string;
    last_name?: string;
}

/**
 * Accept a staff invite (creates user if needed, adds to club_staff)
 * Uses atomic PostgreSQL function to prevent race conditions.
 */
export async function acceptStaffInvite(params: AcceptStaffInviteParams): Promise<{
    user: any;
    token: string;
    club: { id: string; name: string };
    isNewUser: boolean;
}> {
    const { token, password, first_name, last_name } = params;

    // Hash password in Node.js before passing to PG function
    let passwordHash: string | null = null;
    if (password) {
        const bcrypt = await import('bcrypt');
        passwordHash = await bcrypt.hash(password, 10);
    }

    // Call atomic PostgreSQL function — handles locking, validation,
    // user creation, staff insertion, and invite acceptance in one transaction
    const { data, error } = await (supabase.rpc as any)('accept_staff_invite', {
        p_token: token,
        p_password_hash: passwordHash,
        p_first_name: first_name || null,
        p_last_name: last_name || null,
    });

    if (error) {
        // Map PG errors to application errors
        const msg = error.message || '';
        if (msg.includes('already been accepted')) {
            throw new BadRequestError('This invite has already been accepted');
        }
        if (msg.includes('expired')) {
            throw new BadRequestError('This invite has expired. Please request a new one.');
        }
        if (msg.includes('Invalid invite token')) {
            throw new BadRequestError('Invalid invite token');
        }
        if (msg.includes('already staff')) {
            throw new ConflictError('You are already staff at this club');
        }
        if (msg.includes('required for new users')) {
            throw new BadRequestError('Password, first name, and last name are required for new users');
        }
        if (msg.includes('club owner as staff')) {
            throw new BadRequestError('Cannot add club owner as staff');
        }
        throw new BadRequestError(`Failed to accept invite: ${msg}`);
    }

    // rpc returns an array; take first row
    const result = Array.isArray(data) ? data[0] : data;

    if (!result) {
        throw new BadRequestError('Failed to accept invite');
    }

    const user = {
        id: result.out_user_id,
        email: result.out_user_email,
        role: result.out_user_role,
        first_name: result.out_user_first_name,
        last_name: result.out_user_last_name,
    };

    await createAuditLog({
        actor_user_id: user.id,
        action: 'STAFF_INVITE_ACCEPTED',
        entity_type: 'club_staff',
        entity_id: result.out_club_id,
        metadata: { club_id: result.out_club_id, invited_email: user.email }
    });

    // Generate JWT using centralized token generator
    const { generateToken } = await import('../auth/auth.service');
    const jwtToken = generateToken(user as any);

    logger.info(`Staff invite accepted: ${user.email} joined club ${result.out_club_name}`);

    return {
        user,
        token: jwtToken,
        club: { id: result.out_club_id, name: result.out_club_name },
        isNewUser: result.out_is_new_user,
    };
}

// ============================================
// Onboarding Setup Completion
// ============================================

// ============================================
// Club Players Management
// ============================================

interface GetClubPlayersOptions {
    search?: string;
    level?: number;
    gender?: string;
    page?: number;
    limit?: number;
}

interface PaginatedPlayers {
    players: ClubGuest[];
    total: number;
    page: number;
    limit: number;
    total_pages: number;
}

export async function getClubPlayers(
    clubId: string,
    options: GetClubPlayersOptions = {}
): Promise<PaginatedPlayers> {
    const page = options.page || 1;
    const limit = Math.min(options.limit || 20, 100);
    const offset = (page - 1) * limit;

    let query = supabase
        .from('club_guests')
        .select('*', { count: 'exact' })
        .eq('club_id', clubId)
        .eq('is_player', true)
        .order('name');

    if (options.search) {
        query = query.ilike('name', `%${options.search}%`);
    }
    if (options.level) {
        query = query.eq('level', options.level);
    }
    if (options.gender) {
        query = query.eq('gender', options.gender);
    }

    query = query.range(offset, offset + limit - 1);

    const { data: players, error, count } = await query;

    if (error) {
        throw new BadRequestError(`Failed to fetch players: ${error.message}`);
    }

    const total = count || 0;

    return {
        players: players || [],
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
    };
}

/**
 * Search all club guests (not just is_player) by name or phone.
 * Used by the roster builder to find any guest.
 */
export async function searchClubGuests(
    clubId: string,
    search: string,
    limit: number = 8
): Promise<ClubGuest[]> {
    // Search by name OR phone using PostgREST or() filter
    const { data, error } = await supabase
        .from('club_guests')
        .select('*')
        .eq('club_id', clubId)
        .or(`name.ilike.%${search}%,phone.ilike.%${search}%`)
        .order('name')
        .limit(limit);

    if (error) {
        throw new BadRequestError(`Failed to search guests: ${error.message}`);
    }

    return data || [];
}

interface CreateClubPlayerParams {
    clubId: string;
    name: string;
    phone: string;
    level?: number;
    gender?: Gender;
    email?: string;
    notes?: string;
}

export async function createClubPlayer(params: CreateClubPlayerParams): Promise<ClubGuest> {
    const normalizedPhone = params.phone.replace(/\s+/g, '');

    // Check if phone already exists for this club
    const { data: existing } = await supabase
        .from('club_guests')
        .select('id')
        .eq('club_id', params.clubId)
        .eq('phone', normalizedPhone)
        .single();

    if (existing) {
        throw new ConflictError('A player with this phone number already exists in your club');
    }

    const { data: player, error } = await supabase
        .from('club_guests')
        .insert({
            club_id: params.clubId,
            name: params.name,
            phone: normalizedPhone,
            level: params.level || null,
            gender: params.gender || null,
            email: params.email || null,
            notes: params.notes || null,
            is_player: true,
        })
        .select()
        .single();

    if (error) {
        throw new BadRequestError(`Failed to create player: ${error.message}`);
    }

    return player;
}

interface UpdateClubPlayerParams {
    name?: string;
    phone?: string;
    level?: number | null;
    gender?: Gender | null;
    email?: string | null;
    notes?: string | null;
}

export async function updateClubPlayer(
    clubId: string,
    playerId: string,
    params: UpdateClubPlayerParams
): Promise<ClubGuest> {
    // Verify player belongs to club
    const { data: existing, error: fetchError } = await supabase
        .from('club_guests')
        .select('*')
        .eq('id', playerId)
        .eq('club_id', clubId)
        .single();

    if (fetchError || !existing) {
        throw new NotFoundError('Player not found');
    }

    const updateData: Record<string, unknown> = {};
    if (params.name !== undefined) updateData.name = params.name;
    if (params.phone !== undefined) updateData.phone = params.phone.replace(/\s+/g, '');
    if (params.level !== undefined) updateData.level = params.level;
    if (params.gender !== undefined) updateData.gender = params.gender;
    if (params.email !== undefined) updateData.email = params.email;
    if (params.notes !== undefined) updateData.notes = params.notes;

    const { data: player, error } = await supabase
        .from('club_guests')
        .update(updateData)
        .eq('id', playerId)
        .select()
        .single();

    if (error) {
        throw new BadRequestError(`Failed to update player: ${error.message}`);
    }

    return player;
}

export async function deleteClubPlayer(clubId: string, playerId: string): Promise<void> {
    const { data: existing, error: fetchError } = await supabase
        .from('club_guests')
        .select('id')
        .eq('id', playerId)
        .eq('club_id', clubId)
        .single();

    if (fetchError || !existing) {
        throw new NotFoundError('Player not found');
    }

    const { error } = await supabase
        .from('club_guests')
        .delete()
        .eq('id', playerId);

    if (error) {
        throw new BadRequestError(`Failed to delete player: ${error.message}`);
    }
}

interface ImportPlayerRow {
    name: string;
    phone: string;
    level?: number;
    gender?: string;
    email?: string;
}

interface ImportResult {
    imported: number;
    skipped: number;
    errors: string[];
}

export async function importClubPlayers(
    clubId: string,
    rows: ImportPlayerRow[]
): Promise<ImportResult> {
    const result: ImportResult = { imported: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rowNum = i + 1;

        if (!row.name || !row.phone) {
            result.errors.push(`Row ${rowNum}: name and phone are required`);
            continue;
        }

        const normalizedPhone = row.phone.replace(/\s+/g, '');

        // Validate level if provided
        if (row.level !== undefined && (row.level < 1 || row.level > 10)) {
            result.errors.push(`Row ${rowNum}: level must be between 1 and 10`);
            continue;
        }

        // Validate gender if provided
        if (row.gender && !['MALE', 'FEMALE'].includes(row.gender.toUpperCase())) {
            result.errors.push(`Row ${rowNum}: gender must be MALE or FEMALE`);
            continue;
        }

        // Check if phone already exists
        const { data: existing } = await supabase
            .from('club_guests')
            .select('id')
            .eq('club_id', clubId)
            .eq('phone', normalizedPhone)
            .single();

        if (existing) {
            // Update existing record and mark as player
            await supabase
                .from('club_guests')
                .update({
                    name: row.name,
                    level: row.level || null,
                    gender: row.gender ? row.gender.toUpperCase() : null,
                    email: row.email || null,
                    is_player: true,
                })
                .eq('id', existing.id);
            result.skipped++;
            continue;
        }

        const { error } = await supabase
            .from('club_guests')
            .insert({
                club_id: clubId,
                name: row.name,
                phone: normalizedPhone,
                level: row.level || null,
                gender: row.gender ? row.gender.toUpperCase() : null,
                email: row.email || null,
                is_player: true,
            });

        if (error) {
            result.errors.push(`Row ${rowNum}: ${error.message}`);
        } else {
            result.imported++;
        }
    }

    logger.info(`Club players import for club ${clubId}: ${result.imported} imported, ${result.skipped} skipped, ${result.errors.length} errors`);

    return result;
}

interface EventDetailsForClub {
    id: string;
    booking_id: string;
    status: string;
    gender_rule: string;
    match_type: string;
    required_level: number;
    slots_total: number;
    slots_filled: number;
    male_count: number;
    female_count: number;
    participants: Array<{
        id: string;
        user_id: string | null;
        guest_id: string | null;
        status: string;
        name: string;
        level: number | null;
        gender: string | null;
    }>;
}

export async function getEventDetailsForClub(
    clubId: string,
    eventId: string
): Promise<EventDetailsForClub> {
    // Fetch event and verify it belongs to this club
    const { data: event, error } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .eq('club_id', clubId)
        .single();

    if (error || !event) {
        throw new NotFoundError('Event not found');
    }

    // Fetch participants with user/guest info
    const { data: participants, error: partError } = await supabase
        .from('event_participants')
        .select(`
            id, user_id, guest_id, status,
            users(first_name, last_name, level, gender),
            club_guests(name, level, gender)
        `)
        .eq('event_id', eventId)
        .eq('status', 'ACTIVE');

    if (partError) {
        throw new BadRequestError(`Failed to fetch participants: ${partError.message}`);
    }

    const mappedParticipants = (participants || []).map((p: any) => {
        if (p.users) {
            return {
                id: p.id,
                user_id: p.user_id,
                guest_id: null,
                status: p.status,
                name: `${p.users.first_name} ${p.users.last_name}`,
                level: p.users.level,
                gender: p.users.gender,
            };
        } else if (p.club_guests) {
            return {
                id: p.id,
                user_id: null,
                guest_id: p.guest_id,
                status: p.status,
                name: p.club_guests.name,
                level: p.club_guests.level,
                gender: p.club_guests.gender,
            };
        }
        return {
            id: p.id,
            user_id: p.user_id,
            guest_id: p.guest_id,
            status: p.status,
            name: 'Unknown',
            level: null,
            gender: null,
        };
    });

    return {
        id: event.id,
        booking_id: event.booking_id,
        status: event.status,
        gender_rule: event.gender_rule,
        match_type: event.match_type,
        required_level: event.required_level,
        slots_total: event.slots_total,
        slots_filled: event.slots_filled,
        male_count: event.male_count,
        female_count: event.female_count,
        participants: mappedParticipants,
    };
}

export async function addPlayerToEvent(
    clubId: string,
    eventId: string,
    guestId: string
): Promise<EventDetailsForClub> {
    // 1. Fetch event (must be OPEN, belong to club)
    const { data: event, error: eventError } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .eq('club_id', clubId)
        .single();

    if (eventError || !event) {
        throw new NotFoundError('Event not found');
    }

    if (event.status !== 'OPEN') {
        throw new BadRequestError(`Cannot add player to event with status ${event.status}`);
    }

    if (event.slots_filled >= event.slots_total) {
        throw new BadRequestError('Event is already full');
    }

    // 2. Fetch guest (must belong to club, must have level + gender)
    const { data: guest, error: guestError } = await supabase
        .from('club_guests')
        .select('*')
        .eq('id', guestId)
        .eq('club_id', clubId)
        .single();

    if (guestError || !guest) {
        throw new NotFoundError('Player not found');
    }

    if (!guest.level || !guest.gender) {
        throw new BadRequestError('Player must have level and gender set to join an event');
    }

    // 3. Validate skill: |guest.level - event.required_level| <= 2
    if (Math.abs(guest.level - event.required_level) > 2) {
        throw new BadRequestError(
            `Player level ${guest.level} is too far from event level ${event.required_level} (max difference: 2)`
        );
    }

    // 4. Validate gender
    if (event.gender_rule === 'MIXED') {
        if (guest.gender === 'MALE' && event.male_count >= 2) {
            throw new BadRequestError('Maximum 2 male players in a mixed game');
        }
        if (guest.gender === 'FEMALE' && event.female_count >= 2) {
            throw new BadRequestError('Maximum 2 female players in a mixed game');
        }
    } else if (event.gender_rule === 'SAME_GENDER') {
        // Determine existing gender from first participant
        if (event.slots_filled > 0) {
            const existingGender = event.male_count > 0 ? 'MALE' : 'FEMALE';
            if (guest.gender !== existingGender) {
                throw new BadRequestError(`This is a same-gender game for ${existingGender} players`);
            }
        }
    }

    // 5. Check guest not already a participant
    const { data: existingParticipant } = await supabase
        .from('event_participants')
        .select('id')
        .eq('event_id', eventId)
        .eq('guest_id', guestId)
        .eq('status', 'ACTIVE')
        .single();

    if (existingParticipant) {
        throw new ConflictError('Player is already in this event');
    }

    // 6. Insert event_participants with guest_id
    const { error: insertError } = await supabase
        .from('event_participants')
        .insert({
            event_id: eventId,
            user_id: null,
            guest_id: guestId,
            status: 'ACTIVE',
            payment_id: null,
        });

    if (insertError) {
        throw new BadRequestError(`Failed to add player: ${insertError.message}`);
    }

    // 7. Update event counters
    const newSlotsFilled = event.slots_filled + 1;
    const newMaleCount = guest.gender === 'MALE' ? event.male_count + 1 : event.male_count;
    const newFemaleCount = guest.gender === 'FEMALE' ? event.female_count + 1 : event.female_count;

    const eventUpdate: Record<string, unknown> = {
        slots_filled: newSlotsFilled,
        male_count: newMaleCount,
        female_count: newFemaleCount,
    };

    // 8. If slots_filled == slots_total → confirm event
    if (newSlotsFilled >= event.slots_total) {
        eventUpdate.status = 'CONFIRMED';

        // Update booking status to CONFIRMED
        await supabase
            .from('bookings')
            .update({ status: 'CONFIRMED' })
            .eq('id', event.booking_id);

        // Update slot status to BOOKED
        await supabase
            .from('court_slots')
            .update({ status: 'BOOKED' })
            .eq('id', event.slot_id);
    }

    await supabase
        .from('events')
        .update(eventUpdate)
        .eq('id', eventId);

    logger.info(`Player ${guestId} added to event ${eventId} in club ${clubId} (${newSlotsFilled}/${event.slots_total})`);

    // 9. Return updated event details
    return getEventDetailsForClub(clubId, eventId);
}

/**
 * Get user-initiated cancellation alerts for a club
 * Returns bookings where cancelled_by='USER' and admin_dismissed_at IS NULL
 */
export async function getCancellationAlerts(clubId: string) {
    const { data: bookings, error } = await supabase
        .from('bookings')
        .select(`
            *,
            clubs:club_id(name),
            courts:court_id(name)
        `)
        .eq('club_id', clubId)
        .eq('cancelled_by', 'USER')
        .is('admin_dismissed_at', null)
        .in('status', ['CANCELLED', 'REFUNDED'])
        .order('updated_at', { ascending: false });

    if (error) {
        logger.error('Failed to fetch cancellation alerts', error);
        return [];
    }

    // Enrich with guest phone if available
    const enriched = await Promise.all((bookings || []).map(async (booking: any) => {
        let customerPhone: string | null = null;
        let customerName: string | null = null;

        if (booking.guest_id) {
            const { data: guest } = await supabase
                .from('club_guests')
                .select('name, phone')
                .eq('id', booking.guest_id)
                .single();
            customerPhone = guest?.phone || null;
            customerName = guest?.name || null;
        } else if (booking.user_id) {
            const { data: user } = await supabase
                .from('users')
                .select('first_name, last_name, phone_number')
                .eq('id', booking.user_id)
                .single();
            customerPhone = user?.phone_number || null;
            customerName = user ? `${user.first_name} ${user.last_name}` : null;
        }

        return {
            ...booking,
            customer_name: customerName,
            customer_phone: customerPhone,
            court_name: booking.courts?.name || null,
        };
    }));

    return enriched;
}

/**
 * Dismiss a cancellation alert
 */
export async function dismissCancellationAlert(clubId: string, bookingId: string) {
    const { error } = await supabase
        .from('bookings')
        .update({ admin_dismissed_at: new Date().toISOString() })
        .eq('id', bookingId)
        .eq('club_id', clubId)
        .eq('cancelled_by', 'USER');

    if (error) {
        logger.error('Failed to dismiss cancellation alert', error);
        throw new BadRequestError('Failed to dismiss alert');
    }
}

// ============================================
// Recurring Bookings
// ============================================

/**
 * Generate all occurrence dates for a recurrence pattern.
 * Dates are YYYY-MM-DD strings. Capped at 1 year from startDate.
 */
function generateOccurrenceDates(
    startDate: string,
    pattern: RecurrencePattern
): string[] {
    const dates: string[] = [];
    const start = new Date(startDate + 'T00:00:00');
    const oneYearLater = new Date(start);
    oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);

    let effectiveEnd: Date;
    if (pattern.end_type === 'date' && pattern.end_date) {
        const endDate = new Date(pattern.end_date + 'T23:59:59');
        effectiveEnd = endDate < oneYearLater ? endDate : oneYearLater;
    } else {
        effectiveEnd = oneYearLater;
    }

    const maxCount = pattern.end_type === 'count' && pattern.count ? pattern.count : 365;

    if (pattern.frequency === 'daily') {
        const current = new Date(start);
        while (current <= effectiveEnd && dates.length < maxCount) {
            dates.push(formatLocalDate(current));
            current.setDate(current.getDate() + 1);
        }
    } else {
        // weekly or biweekly
        const daysOfWeek = pattern.days_of_week || [start.getDay()];
        const weekIncrement = pattern.frequency === 'biweekly' ? 14 : 7;

        // Find the Sunday of the start week
        const weekStart = new Date(start);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());

        while (weekStart <= effectiveEnd && dates.length < maxCount) {
            for (const day of [...daysOfWeek].sort((a, b) => a - b)) {
                const dateForDay = new Date(weekStart);
                dateForDay.setDate(weekStart.getDate() + day);

                if (dateForDay >= start && dateForDay <= effectiveEnd && dates.length < maxCount) {
                    dates.push(formatLocalDate(dateForDay));
                }
            }
            weekStart.setDate(weekStart.getDate() + weekIncrement);
        }
    }

    return dates;
}

function formatLocalDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Build a timezone-aware ISO string from a date (YYYY-MM-DD) and time (HH:MM) in a given timezone.
 */
function buildISOForClub(dateStr: string, time: string, timezone: string): string {
    // Get the UTC offset for this timezone on this date
    const refDate = new Date(dateStr + 'T12:00:00Z');
    const utcParts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'UTC',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hour12: false,
    }).formatToParts(refDate);
    const tzParts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hour12: false,
    }).formatToParts(refDate);

    const toNum = (parts: Intl.DateTimeFormatPart[], type: string) =>
        parseInt(parts.find((p) => p.type === type)?.value ?? '0', 10);

    const utcDate = new Date(Date.UTC(
        toNum(utcParts, 'year'), toNum(utcParts, 'month') - 1, toNum(utcParts, 'day'),
        toNum(utcParts, 'hour') === 24 ? 0 : toNum(utcParts, 'hour'), toNum(utcParts, 'minute')
    ));
    const tzDate = new Date(Date.UTC(
        toNum(tzParts, 'year'), toNum(tzParts, 'month') - 1, toNum(tzParts, 'day'),
        toNum(tzParts, 'hour') === 24 ? 0 : toNum(tzParts, 'hour'), toNum(tzParts, 'minute')
    ));

    const diffMinutes = Math.round((tzDate.getTime() - utcDate.getTime()) / 60000);
    const sign = diffMinutes >= 0 ? '+' : '-';
    const abs = Math.abs(diffMinutes);
    const h = Math.floor(abs / 60).toString().padStart(2, '0');
    const m = (abs % 60).toString().padStart(2, '0');
    const offset = `${sign}${h}:${m}`;

    return `${dateStr}T${time}:00${offset}`;
}

interface RecurringBookingConflict {
    date: string;           // YYYY-MM-DD
    reason: string;         // e.g. "Slot already booked"
    existing_booking?: string; // customer name if applicable
}

interface CreateRecurringBookingParams {
    clubId: string;
    courtId: string;
    label: string;
    time: string;           // HH:MM
    durationMinutes: number;
    startDate: string;      // YYYY-MM-DD
    recurrence: RecurrencePattern;
    guestId?: string;
    customerName?: string;
    customerPhone?: string;
    notes?: string;
    playersCount?: number;
    skipDates?: string[];   // YYYY-MM-DD dates to skip
    createdBy?: string;
}

interface RecurringBookingResult {
    status: 'created' | 'conflicts';
    series_id?: string;
    bookings_created?: number;
    conflicts?: RecurringBookingConflict[];
    all_dates?: string[];
}

export async function createRecurringBookingWithAccess(
    params: CreateRecurringBookingParams
): Promise<RecurringBookingResult> {
    // Verify court belongs to club
    const { data: court, error: courtError } = await supabase
        .from('courts')
        .select('*')
        .eq('id', params.courtId)
        .eq('club_id', params.clubId)
        .eq('is_active', true)
        .single();

    if (courtError || !court) {
        throw new NotFoundError('Court not found or does not belong to this club');
    }

    // Get club timezone
    const { data: club } = await supabase
        .from('clubs')
        .select('timezone')
        .eq('id', params.clubId)
        .single();

    const timezone = club?.timezone || 'Europe/Athens';

    // Generate all occurrence dates
    const allDates = generateOccurrenceDates(params.startDate, params.recurrence);

    if (allDates.length === 0) {
        throw new BadRequestError('No dates generated for the given recurrence pattern');
    }

    // Filter out skipped dates
    const skipSet = new Set(params.skipDates || []);
    const datesToBook = allDates.filter(d => !skipSet.has(d));

    // Build time ranges for all dates
    const dateTimeRanges = datesToBook.map(dateStr => {
        const startAt = buildISOForClub(dateStr, params.time, timezone);
        const startTime = new Date(startAt);
        const endTime = new Date(startTime.getTime() + params.durationMinutes * 60 * 1000);
        return { dateStr, startTime, endTime };
    });

    // Single batch query: fetch all non-AVAILABLE slots on this court for the entire date range
    const earliestStart = dateTimeRanges[0].startTime.toISOString();
    const latestEnd = dateTimeRanges[dateTimeRanges.length - 1].endTime.toISOString();

    const { data: allExistingSlots } = await supabase
        .from('court_slots')
        .select('id, status, start_at, end_at, booking_id')
        .eq('court_id', params.courtId)
        .lt('start_at', latestEnd)
        .gt('end_at', earliestStart)
        .neq('status', 'AVAILABLE');

    const bookedSlots = allExistingSlots || [];

    // Collect conflicting booking IDs for batch name lookup
    const conflictBookingIds = new Set<string>();
    const dateConflictMap = new Map<string, string>(); // dateStr -> booking_id

    const conflicts: RecurringBookingConflict[] = [];
    const validDates: string[] = [];

    for (const { dateStr, startTime, endTime } of dateTimeRanges) {
        const overlapping = bookedSlots.filter(s =>
            new Date(s.start_at) < endTime && new Date(s.end_at) > startTime
        );

        if (overlapping.length > 0) {
            const withBooking = overlapping.find(s => s.booking_id);
            if (withBooking?.booking_id) {
                conflictBookingIds.add(withBooking.booking_id);
                dateConflictMap.set(dateStr, withBooking.booking_id);
            }
            conflicts.push({ date: dateStr, reason: 'Time slot already booked', existing_booking: 'Existing booking' });
        } else {
            validDates.push(dateStr);
        }
    }

    // Single batch query: fetch names for all conflicting bookings
    if (conflictBookingIds.size > 0) {
        const { data: conflictBookings } = await supabase
            .from('bookings')
            .select('id, club_guests(name), users(first_name, last_name)')
            .in('id', Array.from(conflictBookingIds));

        if (conflictBookings) {
            const nameMap = new Map<string, string>();
            for (const eb of conflictBookings as any[]) {
                const name = eb.club_guests?.name
                    || (eb.users ? `${eb.users.first_name} ${eb.users.last_name}` : 'Existing booking');
                nameMap.set(eb.id, name);
            }
            // Update conflict entries with actual names
            for (const conflict of conflicts) {
                const bookingId = dateConflictMap.get(conflict.date);
                if (bookingId && nameMap.has(bookingId)) {
                    conflict.existing_booking = nameMap.get(bookingId)!;
                }
            }
        }
    }

    // If there are conflicts and no skipDates were provided, return conflicts for review
    if (conflicts.length > 0 && !params.skipDates) {
        return {
            status: 'conflicts',
            conflicts,
            all_dates: allDates,
        };
    }

    // Resolve guest: use guest_id if provided, otherwise find-or-create by phone
    let guest: ClubGuest;

    if (params.guestId) {
        const { data: existingGuest, error: guestErr } = await supabase
            .from('club_guests')
            .select('*')
            .eq('id', params.guestId)
            .eq('club_id', params.clubId)
            .single();

        if (guestErr || !existingGuest) {
            throw new NotFoundError('Guest not found');
        }
        guest = existingGuest;
    } else if (params.customerPhone) {
        const normalizedPhone = params.customerPhone.replace(/\s+/g, '');

        const { data: existingGuest } = await supabase
            .from('club_guests')
            .select('*')
            .eq('club_id', params.clubId)
            .eq('phone', normalizedPhone)
            .single();

        if (existingGuest) {
            guest = existingGuest;
            if (params.customerName && existingGuest.name !== params.customerName) {
                await supabase
                    .from('club_guests')
                    .update({ name: params.customerName })
                    .eq('id', existingGuest.id);
            }
        } else {
            const { data: newGuest, error: guestError } = await supabase
                .from('club_guests')
                .insert({
                    club_id: params.clubId,
                    name: params.customerName || 'Unknown',
                    phone: normalizedPhone,
                    notes: params.notes || null,
                })
                .select()
                .single();

            if (guestError || !newGuest) {
                throw new BadRequestError(`Failed to create guest: ${guestError?.message}`);
            }
            guest = newGuest;
        }
    } else {
        throw new BadRequestError('Either guest_id or customer_phone is required');
    }

    // Create the series record
    const { data: series, error: seriesError } = await supabase
        .from('recurring_booking_series')
        .insert({
            club_id: params.clubId,
            court_id: params.courtId,
            label: params.label,
            recurrence_pattern: params.recurrence,
            time: params.time,
            duration_minutes: params.durationMinutes,
            start_date: params.startDate,
            customer_name: guest.name,
            customer_phone: guest.phone,
            notes: params.notes || null,
            players_count: params.playersCount ?? 4,
            created_by: params.createdBy || null,
        })
        .select()
        .single();

    if (seriesError || !series) {
        throw new BadRequestError(`Failed to create recurring series: ${seriesError?.message}`);
    }

    // Create bookings for all valid dates
    let bookingsCreated = 0;
    for (const dateStr of validDates) {
        const startAt = buildISOForClub(dateStr, params.time, timezone);
        const startTime = new Date(startAt);
        const endTime = new Date(startTime.getTime() + params.durationMinutes * 60 * 1000);

        // Find existing AVAILABLE slot or create a new one
        let slot: { id: string } | null = null;

        const { data: existingAvailable } = await supabase
            .from('court_slots')
            .select('id')
            .eq('court_id', params.courtId)
            .eq('start_at', startTime.toISOString())
            .eq('end_at', endTime.toISOString())
            .eq('status', 'AVAILABLE')
            .single();

        if (existingAvailable) {
            slot = existingAvailable;
        } else {
            const { data: newSlot, error: slotError } = await supabase
                .from('court_slots')
                .insert({
                    court_id: params.courtId,
                    start_at: startTime.toISOString(),
                    end_at: endTime.toISOString(),
                    status: 'AVAILABLE',
                })
                .select()
                .single();

            if (slotError || !newSlot) {
                logger.warn(`Failed to create slot for recurring booking on ${dateStr}: ${slotError?.message}`);
                continue;
            }
            slot = newSlot;
        }

        // Calculate price
        let priceTotal = 0;
        let currency = 'EUR';
        try {
            const price = await calculateSlotPrice(params.clubId, params.courtId, startTime, params.durationMinutes);
            priceTotal = price.amount;
            currency = price.currency;
        } catch {
            logger.warn(`No pricing rule for recurring booking on ${dateStr}`);
        }

        // Create booking
        const { data: booking, error: bookingError } = await supabase
            .from('bookings')
            .insert({
                type: 'MANUAL',
                user_id: null,
                guest_id: guest.id,
                club_id: params.clubId,
                court_id: params.courtId,
                slot_id: slot.id,
                start_at: startTime.toISOString(),
                end_at: endTime.toISOString(),
                status: 'CONFIRMED',
                price_total: priceTotal,
                currency,
                players_count: params.playersCount ?? 4,
                series_id: series.id,
                // TODO: uncomment after running migration 024_booking_notes.sql
                // notes: params.notes || null,
            })
            .select()
            .single();

        if (bookingError || !booking) {
            logger.warn(`Failed to create recurring booking on ${dateStr}: ${bookingError?.message}`);
            continue;
        }

        // Mark slot as booked
        await supabase
            .from('court_slots')
            .update({ status: 'BOOKED', booking_id: booking.id })
            .eq('id', slot.id);

        // Create booking_players (roster) — seat 1 = booker, rest reserved
        const playersCount = params.playersCount ?? 4;
        const playerRows: Array<{
            booking_id: string;
            guest_id: string | null;
            seat_number: number;
            status: 'filled' | 'reserved';
            reserved_by: string | null;
        }> = [];

        playerRows.push({
            booking_id: booking.id,
            guest_id: guest.id,
            seat_number: 1,
            status: 'filled',
            reserved_by: guest.id,
        });

        for (let i = 2; i <= playersCount; i++) {
            playerRows.push({
                booking_id: booking.id,
                guest_id: null,
                seat_number: i,
                status: 'reserved',
                reserved_by: guest.id,
            });
        }

        await supabase.from('booking_players').insert(playerRows);

        bookingsCreated++;
    }

    logger.info(`Recurring series ${series.id} created: ${bookingsCreated} bookings for club ${params.clubId}`);

    return {
        status: 'created',
        series_id: series.id,
        bookings_created: bookingsCreated,
    };
}

/**
 * Cancel bookings in a recurring series.
 * scope: 'all' = cancel all future bookings, 'future' = cancel from a specific date onward
 */
export async function cancelSeriesBookings(
    clubId: string,
    seriesId: string,
    scope: 'all' | 'future',
    fromDate?: string
): Promise<{ cancelled_count: number }> {
    // Verify series belongs to club
    const { data: series, error: seriesError } = await supabase
        .from('recurring_booking_series')
        .select('*')
        .eq('id', seriesId)
        .eq('club_id', clubId)
        .single();

    if (seriesError || !series) {
        throw new NotFoundError('Recurring series not found');
    }

    let query = supabase
        .from('bookings')
        .update({ status: 'CANCELLED' })
        .eq('series_id', seriesId)
        .eq('status', 'CONFIRMED');

    if (scope === 'future' && fromDate) {
        // Cancel from the specified date onward
        query = query.gte('start_at', fromDate);
    } else {
        // Cancel all future bookings from now
        query = query.gte('start_at', new Date().toISOString());
    }

    const { data: cancelled, error } = await query.select('id, slot_id');

    if (error) {
        throw new BadRequestError(`Failed to cancel series bookings: ${error.message}`);
    }

    // Release slots
    if (cancelled && cancelled.length > 0) {
        const slotIds = cancelled.map((b: any) => b.slot_id).filter(Boolean);
        if (slotIds.length > 0) {
            await supabase
                .from('court_slots')
                .update({ status: 'AVAILABLE', booking_id: null })
                .in('id', slotIds);
        }
    }

    const cancelledCount = cancelled?.length || 0;
    logger.info(`Cancelled ${cancelledCount} bookings from series ${seriesId}`);

    return { cancelled_count: cancelledCount };
}

/**
 * Detach a single booking from its series (used when editing a single occurrence).
 */
export async function detachBookingFromSeries(bookingId: string, clubId: string): Promise<void> {
    const { error } = await supabase
        .from('bookings')
        .update({ series_id: null })
        .eq('id', bookingId)
        .eq('club_id', clubId);

    if (error) {
        throw new BadRequestError(`Failed to detach booking: ${error.message}`);
    }
}

// ============================================
// Booking Players (Roster)
// ============================================

interface BookingPlayerWithGuest extends BookingPlayer {
    guest_name?: string;
    guest_phone?: string;
    reserved_by_name?: string;
}

export async function getBookingPlayers(bookingId: string): Promise<BookingPlayerWithGuest[]> {
    const { data, error } = await supabase
        .from('booking_players')
        .select(`
            id, booking_id, guest_id, seat_number, status, reserved_by, created_at,
            guest:club_guests!booking_players_guest_id_fkey(id, name, phone),
            reserver:club_guests!booking_players_reserved_by_fkey(id, name)
        `)
        .eq('booking_id', bookingId)
        .order('seat_number');

    if (error) {
        throw new BadRequestError(`Failed to fetch booking players: ${error.message}`);
    }

    return (data || []).map((row: any) => ({
        id: row.id,
        booking_id: row.booking_id,
        guest_id: row.guest_id,
        seat_number: row.seat_number,
        status: row.status,
        reserved_by: row.reserved_by,
        created_at: row.created_at,
        guest_name: row.guest?.name || undefined,
        guest_phone: row.guest?.phone || undefined,
        reserved_by_name: row.reserver?.name || undefined,
    }));
}

interface AddPlayerData {
    name: string;
    phone: string;
    email?: string;
}

export async function addPlayerToBooking(
    bookingId: string,
    clubId: string,
    seatNumber: number | undefined,
    guestData: AddPlayerData
): Promise<BookingPlayerWithGuest> {
    // Find or create guest
    const normalizedPhone = guestData.phone.replace(/\s+/g, '');

    let guest: ClubGuest;
    const { data: existingGuest } = await supabase
        .from('club_guests')
        .select('*')
        .eq('club_id', clubId)
        .eq('phone', normalizedPhone)
        .single();

    if (existingGuest) {
        guest = existingGuest;
        // Update name if different, ensure is_player
        if (existingGuest.name !== guestData.name || !existingGuest.is_player) {
            await supabase
                .from('club_guests')
                .update({ name: guestData.name, is_player: true })
                .eq('id', existingGuest.id);
        }
    } else {
        const { data: newGuest, error: guestError } = await supabase
            .from('club_guests')
            .insert({
                club_id: clubId,
                name: guestData.name,
                phone: normalizedPhone,
                email: guestData.email || null,
                is_player: true,
            })
            .select()
            .single();

        if (guestError || !newGuest) {
            throw new BadRequestError(`Failed to create guest: ${guestError?.message}`);
        }
        guest = newGuest;
    }

    if (seatNumber !== undefined) {
        // Try to update existing seat row
        const { data: existing } = await supabase
            .from('booking_players')
            .select('*')
            .eq('booking_id', bookingId)
            .eq('seat_number', seatNumber)
            .single();

        if (existing) {
            const { data: updated, error } = await supabase
                .from('booking_players')
                .update({
                    guest_id: guest.id,
                    status: 'filled',
                })
                .eq('id', existing.id)
                .select()
                .single();

            if (error || !updated) {
                throw new BadRequestError('Failed to assign player to seat');
            }

            return {
                ...updated,
                guest_name: guestData.name,
                guest_phone: normalizedPhone,
            };
        }

        // Seat row doesn't exist — create it (adding a new seat to the booking)
        // Also update booking players_count if needed
        const { data: booking } = await supabase
            .from('bookings')
            .select('players_count')
            .eq('id', bookingId)
            .single();

        if (booking && seatNumber > (booking.players_count || 4)) {
            await supabase
                .from('bookings')
                .update({ players_count: seatNumber })
                .eq('id', bookingId);
        }

        const { data: inserted, error: insertError } = await supabase
            .from('booking_players')
            .insert({
                booking_id: bookingId,
                guest_id: guest.id,
                seat_number: seatNumber,
                status: 'filled',
                reserved_by: null,
            })
            .select()
            .single();

        if (insertError || !inserted) {
            throw new BadRequestError(`Failed to add player: ${insertError?.message}`);
        }

        return {
            ...inserted,
            guest_name: guestData.name,
            guest_phone: normalizedPhone,
        };
    } else {
        // Fill first reserved seat
        const { data: reservedSeats } = await supabase
            .from('booking_players')
            .select('*')
            .eq('booking_id', bookingId)
            .eq('status', 'reserved')
            .order('seat_number')
            .limit(1);

        if (!reservedSeats || reservedSeats.length === 0) {
            throw new BadRequestError('No available seats');
        }

        const { data: updated, error } = await supabase
            .from('booking_players')
            .update({
                guest_id: guest.id,
                status: 'filled',
            })
            .eq('id', reservedSeats[0].id)
            .select()
            .single();

        if (error || !updated) {
            throw new BadRequestError('Failed to assign player to seat');
        }

        return {
            ...updated,
            guest_name: guestData.name,
            guest_phone: normalizedPhone,
        };
    }
}

export async function removePlayerFromBooking(
    bookingId: string,
    seatNumber: number,
    action: 'empty' | 'reserve'
): Promise<void> {
    // If removing seat 1 (the booker), promote the next filled player
    if (seatNumber === 1) {
        const { data: allPlayers, error: fetchErr } = await supabase
            .from('booking_players')
            .select('*')
            .eq('booking_id', bookingId)
            .order('seat_number');

        const nextFilled = allPlayers?.find(p => p.seat_number > 1 && p.status === 'filled' && p.guest_id);
        if (!nextFilled) {
            throw new BadRequestError('Cannot remove the only player in the booking');
        }

        // Promote: overwrite seat 1 with the next filled player's data
        const { error: promoteErr } = await supabase
            .from('booking_players')
            .update({
                guest_id: nextFilled.guest_id,
                status: 'filled',
                reserved_by: nextFilled.reserved_by,
            })
            .eq('booking_id', bookingId)
            .eq('seat_number', 1);

        // Handle the vacated seat
        if (action === 'empty') {
            const { error: delErr } = await supabase
                .from('booking_players')
                .delete()
                .eq('booking_id', bookingId)
                .eq('seat_number', nextFilled.seat_number);
        } else {
            const { error: resErr } = await supabase
                .from('booking_players')
                .update({ guest_id: null, status: 'reserved' })
                .eq('booking_id', bookingId)
                .eq('seat_number', nextFilled.seat_number);
        }

        // Update booking guest_id to the promoted player
        const { error: bookingErr } = await supabase
            .from('bookings')
            .update({ guest_id: nextFilled.guest_id })
            .eq('id', bookingId);

        return;
    }

    if (action === 'empty') {
        const { error } = await supabase
            .from('booking_players')
            .delete()
            .eq('booking_id', bookingId)
            .eq('seat_number', seatNumber);

        if (error) {
            throw new BadRequestError(`Failed to remove player: ${error.message}`);
        }
    } else {
        // Keep the row but clear the guest
        const { error } = await supabase
            .from('booking_players')
            .update({
                guest_id: null,
                status: 'reserved',
            })
            .eq('booking_id', bookingId)
            .eq('seat_number', seatNumber);

        if (error) {
            throw new BadRequestError(`Failed to reserve seat: ${error.message}`);
        }
    }
}

export async function claimSeatsForBooking(
    bookingId: string,
    clubId: string,
    guestData: AddPlayerData,
    seatCount: number
): Promise<BookingPlayerWithGuest[]> {
    // Find or create the claiming guest
    const normalizedPhone = guestData.phone.replace(/\s+/g, '');

    let guest: ClubGuest;
    const { data: existingGuest } = await supabase
        .from('club_guests')
        .select('*')
        .eq('club_id', clubId)
        .eq('phone', normalizedPhone)
        .single();

    if (existingGuest) {
        guest = existingGuest;
        if (!existingGuest.is_player) {
            await supabase
                .from('club_guests')
                .update({ is_player: true })
                .eq('id', existingGuest.id);
        }
    } else {
        const { data: newGuest, error: guestError } = await supabase
            .from('club_guests')
            .insert({
                club_id: clubId,
                name: guestData.name,
                phone: normalizedPhone,
                is_player: true,
            })
            .select()
            .single();

        if (guestError || !newGuest) {
            throw new BadRequestError(`Failed to create guest: ${guestError?.message}`);
        }
        guest = newGuest;
    }

    // Get all existing booking_players rows
    const { data: existingSeats } = await supabase
        .from('booking_players')
        .select('*')
        .eq('booking_id', bookingId)
        .order('seat_number');

    const takenSeatNumbers = (existingSeats || []).map(s => s.seat_number);

    // Find truly empty seat numbers (no row at all) — use these first
    const emptySeatNumbers = [1, 2, 3, 4].filter(n => !takenSeatNumbers.includes(n));

    if (emptySeatNumbers.length === 0) {
        throw new BadRequestError('No available seats to claim');
    }

    if (seatCount > emptySeatNumbers.length) {
        throw new BadRequestError(`Only ${emptySeatNumbers.length} seats available`);
    }

    const results: BookingPlayerWithGuest[] = [];
    let remaining = seatCount;
    let isFirst = true; // First seat gets filled with the player, rest are reserved

    for (const seatNum of emptySeatNumbers) {
        if (remaining <= 0) break;
        const { data: inserted, error } = await supabase
            .from('booking_players')
            .insert({
                booking_id: bookingId,
                guest_id: isFirst ? guest.id : null,
                seat_number: seatNum,
                status: isFirst ? 'filled' : 'reserved',
                reserved_by: guest.id,
            })
            .select()
            .single();

        if (!error && inserted) {
            results.push({
                ...inserted,
                ...(isFirst ? { guest_name: guestData.name, guest_phone: guestData.phone } : { reserved_by_name: guestData.name }),
            });
            remaining--;
            isFirst = false;
        }
    }

    // Update booking players_count if we added seats beyond original count
    const { data: booking } = await supabase
        .from('bookings')
        .select('players_count')
        .eq('id', bookingId)
        .single();

    if (booking) {
        const { count } = await supabase
            .from('booking_players')
            .select('*', { count: 'exact', head: true })
            .eq('booking_id', bookingId);

        if (count && count > (booking.players_count || 0)) {
            await supabase
                .from('bookings')
                .update({ players_count: count })
                .eq('id', bookingId);
        }
    }

    return results;
}

// ============================================
// Club Gallery
// ============================================

export async function getClubGallery(clubId: string): Promise<ClubGalleryImage[]> {
    const { data, error } = await supabase
        .from('club_gallery')
        .select('*')
        .eq('club_id', clubId)
        .order('position', { ascending: true });

    if (error) throw new BadRequestError(`Failed to fetch gallery: ${error.message}`);
    return data || [];
}

export async function uploadGalleryImage(params: {
    clubId: string;
    buffer: Buffer;
    mimeType: string;
    originalName: string;
}): Promise<ClubGalleryImage> {
    const { clubId, buffer, mimeType, originalName } = params;
    const ext = originalName.split('.').pop() || 'jpg';
    const fileName = `${clubId}/gallery_${Date.now()}_${randomUUID().slice(0, 8)}.${ext}`;
    const bucket = 'club-images';

    const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(fileName, buffer, {
            contentType: mimeType,
            upsert: false,
        });

    if (uploadError) {
        throw new BadRequestError(`Failed to upload image: ${uploadError.message}`);
    }

    const { data: urlData } = supabase.storage
        .from(bucket)
        .getPublicUrl(fileName);

    // Get next position
    const { data: existing } = await supabase
        .from('club_gallery')
        .select('position')
        .eq('club_id', clubId)
        .order('position', { ascending: false })
        .limit(1);

    const nextPosition = (existing && existing.length > 0) ? existing[0].position + 1 : 0;

    const { data, error } = await supabase
        .from('club_gallery')
        .insert({
            club_id: clubId,
            url: urlData.publicUrl,
            position: nextPosition,
        })
        .select()
        .single();

    if (error) throw new BadRequestError(`Failed to save gallery image: ${error.message}`);
    return data;
}

export async function deleteGalleryImage(clubId: string, imageId: string): Promise<void> {
    // Fetch the image to get the URL for storage cleanup
    const { data: image, error: fetchError } = await supabase
        .from('club_gallery')
        .select('*')
        .eq('id', imageId)
        .eq('club_id', clubId)
        .single();

    if (fetchError || !image) throw new NotFoundError('Gallery image not found');

    // Delete from database
    const { error } = await supabase
        .from('club_gallery')
        .delete()
        .eq('id', imageId)
        .eq('club_id', clubId);

    if (error) throw new BadRequestError(`Failed to delete gallery image: ${error.message}`);

    // Try to delete from storage (best-effort)
    try {
        const url = new URL(image.url);
        const pathParts = url.pathname.split('/club-images/');
        if (pathParts[1]) {
            await supabase.storage.from('club-images').remove([decodeURIComponent(pathParts[1])]);
        }
    } catch {
        // Storage cleanup is best-effort
    }
}

// ============================================
// Player History
// ============================================

interface PlayerHistoryOptions {
    page?: number;
    limit?: number;
}

interface PlayerHistoryBooking {
    id: string;
    type: string;
    court_name: string;
    start_at: string;
    end_at: string;
    status: string;
    players_count: number | null;
    co_players: Array<{ id: string; name: string }>;
}

interface PlayerHistoryResult {
    bookings: PlayerHistoryBooking[];
    stats: {
        total_games: number;
        most_frequent_co_player: { name: string; count: number } | null;
        preferred_court: { name: string; count: number } | null;
        preferred_hour: number | null;
    };
    total: number;
    page: number;
    limit: number;
    total_pages: number;
}

export async function getPlayerHistory(
    clubId: string,
    guestId: string,
    options: PlayerHistoryOptions = {}
): Promise<PlayerHistoryResult> {
    const page = options.page || 1;
    const limit = Math.min(options.limit || 20, 100);
    const offset = (page - 1) * limit;

    // Verify guest belongs to this club
    const { data: guest, error: guestError } = await supabase
        .from('club_guests')
        .select('id')
        .eq('id', guestId)
        .eq('club_id', clubId)
        .single();

    if (guestError || !guest) {
        throw new NotFoundError('Player not found in this club');
    }

    // Find all bookings where this guest is a booking_player (filled seat)
    const { data: playerRows, error: playerError } = await supabase
        .from('booking_players')
        .select('booking_id')
        .eq('guest_id', guestId)
        .eq('status', 'filled');

    if (playerError) {
        throw new BadRequestError(`Failed to fetch player history: ${playerError.message}`);
    }

    // Also find bookings where this guest is the direct booker (guest_id on booking)
    const { data: directBookings, error: directError } = await supabase
        .from('bookings')
        .select('id')
        .eq('club_id', clubId)
        .eq('guest_id', guestId);

    if (directError) {
        throw new BadRequestError(`Failed to fetch player history: ${directError.message}`);
    }

    // Combine unique booking IDs
    const bookingIdSet = new Set<string>();
    for (const row of (playerRows || [])) bookingIdSet.add(row.booking_id);
    for (const row of (directBookings || [])) bookingIdSet.add(row.id);

    const allBookingIds = Array.from(bookingIdSet);

    if (allBookingIds.length === 0) {
        return {
            bookings: [],
            stats: {
                total_games: 0,
                most_frequent_co_player: null,
                preferred_court: null,
                preferred_hour: null,
            },
            total: 0,
            page,
            limit,
            total_pages: 0,
        };
    }

    // Fetch the paginated bookings with court name
    const { data: bookings, error: bookingsError, count } = await supabase
        .from('bookings')
        .select(`
            id,
            type,
            court_id,
            start_at,
            end_at,
            status,
            players_count,
            courts!inner ( name )
        `, { count: 'exact' })
        .in('id', allBookingIds)
        .eq('club_id', clubId)
        .order('start_at', { ascending: false })
        .range(offset, offset + limit - 1);

    if (bookingsError) {
        throw new BadRequestError(`Failed to fetch bookings: ${bookingsError.message}`);
    }

    // Get co-players for each booking
    const bookingIds = (bookings || []).map(b => b.id);
    const { data: allPlayers, error: playersError } = await supabase
        .from('booking_players')
        .select(`
            booking_id,
            guest_id,
            club_guests!booking_players_guest_id_fkey ( id, name )
        `)
        .in('booking_id', bookingIds)
        .eq('status', 'filled');

    if (playersError) {
        throw new BadRequestError(`Failed to fetch co-players: ${playersError.message}`);
    }

    // Build co-players map (exclude the queried guest)
    const coPlayersMap = new Map<string, Array<{ id: string; name: string }>>();
    for (const p of (allPlayers || [])) {
        if (p.guest_id === guestId) continue;
        const guest = p.club_guests as any;
        if (!guest) continue;
        if (!coPlayersMap.has(p.booking_id)) coPlayersMap.set(p.booking_id, []);
        coPlayersMap.get(p.booking_id)!.push({ id: guest.id, name: guest.name });
    }

    const total = count || 0;
    const historyBookings: PlayerHistoryBooking[] = (bookings || []).map(b => ({
        id: b.id,
        type: b.type,
        court_name: (b.courts as any)?.name || 'Unknown',
        start_at: b.start_at,
        end_at: b.end_at,
        status: b.status,
        players_count: b.players_count,
        co_players: coPlayersMap.get(b.id) || [],
    }));

    // --- Compute stats from ALL bookings (not just current page) ---

    // Fetch all bookings for stats (just the fields we need)
    const { data: allBookingsForStats } = await supabase
        .from('bookings')
        .select('id, court_id, start_at, courts!inner ( name )')
        .in('id', allBookingIds)
        .eq('club_id', clubId)
        .in('status', ['CONFIRMED', 'PENDING_PAYMENT']);

    // Fetch all co-players for stats
    const { data: allCoPlayersForStats } = await supabase
        .from('booking_players')
        .select('booking_id, guest_id, club_guests!booking_players_guest_id_fkey ( id, name )')
        .in('booking_id', allBookingIds)
        .eq('status', 'filled')
        .neq('guest_id', guestId);

    // Most frequent co-player
    const coPlayerCounts = new Map<string, { name: string; count: number }>();
    for (const p of (allCoPlayersForStats || [])) {
        const g = p.club_guests as any;
        if (!g) continue;
        const existing = coPlayerCounts.get(g.id);
        if (existing) {
            existing.count++;
        } else {
            coPlayerCounts.set(g.id, { name: g.name, count: 1 });
        }
    }
    let mostFrequentCoPlayer: { name: string; count: number } | null = null;
    for (const entry of coPlayerCounts.values()) {
        if (!mostFrequentCoPlayer || entry.count > mostFrequentCoPlayer.count) {
            mostFrequentCoPlayer = entry;
        }
    }

    // Preferred court
    const courtCounts = new Map<string, { name: string; count: number }>();
    for (const b of (allBookingsForStats || [])) {
        const courtName = (b.courts as any)?.name || 'Unknown';
        const existing = courtCounts.get(b.court_id);
        if (existing) {
            existing.count++;
        } else {
            courtCounts.set(b.court_id, { name: courtName, count: 1 });
        }
    }
    let preferredCourt: { name: string; count: number } | null = null;
    for (const entry of courtCounts.values()) {
        if (!preferredCourt || entry.count > preferredCourt.count) {
            preferredCourt = entry;
        }
    }

    // Preferred hour
    const hourCounts = new Map<number, number>();
    for (const b of (allBookingsForStats || [])) {
        const hour = new Date(b.start_at).getUTCHours();
        hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
    }
    let preferredHour: number | null = null;
    let maxHourCount = 0;
    for (const [hour, c] of hourCounts.entries()) {
        if (c > maxHourCount) {
            maxHourCount = c;
            preferredHour = hour;
        }
    }

    return {
        bookings: historyBookings,
        stats: {
            total_games: allBookingIds.length,
            most_frequent_co_player: mostFrequentCoPlayer,
            preferred_court: preferredCourt,
            preferred_hour: preferredHour,
        },
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
    };
}

export async function reorderGalleryImages(clubId: string, imageIds: string[]): Promise<void> {
    // Update positions based on the order of IDs provided
    for (let i = 0; i < imageIds.length; i++) {
        const { error } = await supabase
            .from('club_gallery')
            .update({ position: i })
            .eq('id', imageIds[i])
            .eq('club_id', clubId);

        if (error) throw new BadRequestError(`Failed to reorder gallery: ${error.message}`);
    }
}
