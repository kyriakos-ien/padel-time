import supabase from '../db/client';
import { BadRequestError, NotFoundError, ForbiddenError, ConflictError } from '../utils/errors';
import { Club, Court, ClubOpenHours, PricingRule, CourtType, SportType, SlotDuration, Booking, ClubGuest, ClubStaff } from '../types/database';
import { createAuditLog } from '../utils/audit';
import { calculateSlotPrice } from '../payments/pricing.service';
import { logger } from '../utils/logger';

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
    latitude: number;
    longitude: number;
    phone: string;
    email: string;
    website?: string | null;
    facebook_url?: string | null;
    instagram_url?: string | null;
    slot_durations?: SlotDuration[];
}

export async function createClub(params: CreateClubParams): Promise<Club> {
    const locationWKT = `SRID=4326;POINT(${params.longitude} ${params.latitude})`;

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
    court: { id: string; name: string };
    user: { id: string; first_name: string; last_name: string } | null;
    guest: { id: string; name: string; phone: string } | null;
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

    // Calculate price
    let priceTotal = 0;
    let currency = 'EUR';
    try {
        const price = await calculateSlotPrice(params.clubId, params.courtId, startTime);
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
export async function getUserClubs(userId: string, isAdmin: boolean): Promise<Club[]> {
    if (isAdmin) {
        // Superadmin sees all clubs
        const { data: clubs, error } = await supabase
            .from('clubs')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            throw new BadRequestError(`Failed to fetch clubs: ${error.message}`);
        }
        return clubs || [];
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

export async function getClubBookingsWithAccess(
    clubId: string,
    options: { from?: string; to?: string; status?: string } = {}
): Promise<BookingWithDetails[]> {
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

interface CreateManualBookingWithAccessParams {
    clubId: string;
    courtId: string;
    startAt: string;
    durationMinutes: number;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    notes?: string;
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

    // Check for existing slot
    const { data: existingSlot } = await supabase
        .from('court_slots')
        .select('*')
        .eq('court_id', params.courtId)
        .eq('start_at', startTime.toISOString())
        .single();

    let slot: any;

    if (existingSlot) {
        if (existingSlot.status !== 'AVAILABLE') {
            throw new ConflictError('This time slot is not available');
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
        const price = await calculateSlotPrice(params.clubId, params.courtId, startTime);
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
            currency: currency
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

    logger.info(`Manual booking created: ${booking.id} for guest ${guest.id}`);

    return { booking, guest, slot };
}

export async function getClubRevenueWithAccess(
    clubId: string,
    options: { from?: string; to?: string } = {}
): Promise<RevenueStats> {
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
            users(id, first_name, last_name, email)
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
// Onboarding Setup Completion
// ============================================

/**
 * Mark a club's setup as complete and activate it
 */
export async function completeSetup(clubId: string): Promise<Club> {
    // Update the club to mark setup as complete and activate it
    const { data: club, error } = await supabase
        .from('clubs')
        .update({
            setup_completed: true,
            is_active: true
        })
        .eq('id', clubId)
        .select()
        .single();

    if (error || !club) {
        throw new BadRequestError(`Failed to complete setup: ${error?.message || 'Club not found'}`);
    }

    await createAuditLog({
        actor_user_id: club.owner_user_id,
        action: 'CLUB_SETUP_COMPLETED',
        entity_type: 'club',
        entity_id: clubId,
        metadata: {}
    });

    logger.info(`Club setup completed: ${club.name} (${clubId})`);

    return club;
}
