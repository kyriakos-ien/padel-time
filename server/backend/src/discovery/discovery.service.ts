import supabase from '../db/client';
import { Club, Court, CourtSlot, ClubOpenHours, SlotDuration } from '../types/database';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';

const DEFAULT_RADIUS_KM = parseFloat(process.env.DEFAULT_SEARCH_RADIUS_KM || '20');

/**
 * Parse WKB (Well-Known Binary) hex string to extract coordinates
 * WKB format for EWKB Point: byte_order(1) + type(4) + srid(4) + X(8) + Y(8)
 */
function parseWKBPoint(wkbHex: string): { lat: number; lng: number } | null {
    try {
        // For little-endian EWKB Point:
        // Bytes 0: byte order (01 = little endian)
        // Bytes 1-4: type with SRID flag (01000020 = Point with SRID)
        // Bytes 5-8: SRID (E6100000 = 4326 in little endian)
        // Bytes 9-16: X coordinate (lng) as double
        // Bytes 17-24: Y coordinate (lat) as double
        if (wkbHex.length < 50) return null;

        const xHex = wkbHex.substring(18, 34); // 16 hex chars = 8 bytes for X (lng)
        const yHex = wkbHex.substring(34, 50); // 16 hex chars = 8 bytes for Y (lat)

        // Convert little-endian hex to double
        const xBuffer = Buffer.from(xHex, 'hex');
        const yBuffer = Buffer.from(yHex, 'hex');

        const lng = xBuffer.readDoubleLE(0);
        const lat = yBuffer.readDoubleLE(0);

        return { lat, lng };
    } catch (e) {
        return null;
    }
}

/**
 * Find nearby clubs using PostGIS
 * Returns clubs with lat, lng, and distance_km fields for map display
 */
export async function findNearbyClubs(
    lat: number,
    lng: number,
    radiusKm: number = DEFAULT_RADIUS_KM
): Promise<any[]> {
    // Use PostGIS ST_DWithin for efficient geo search
    // Note: ST_DWithin uses meters for geography type
    const radiusMeters = radiusKm * 1000;

    const { data, error } = await supabase.rpc('find_nearby_clubs', {
        search_lat: lat,
        search_lng: lng,
        radius_meters: radiusMeters
    });

    if (error) {
        logger.error('Failed to search nearby clubs', error);
        // Fallback to manual query if RPC not available
        return fallbackNearbyClubsSearch(lat, lng, radiusKm);
    }

    if (!data) return [];

    // Process response - check if RPC returns lat/lng directly or needs WKB parsing
    return data.map((club: any) => {
        let clubLat = club.lat;
        let clubLng = club.lng;

        // If lat/lng not in response, try to parse from WKB location
        if ((clubLat === undefined || clubLng === undefined) && club.location) {
            const coords = parseWKBPoint(club.location);
            if (coords) {
                clubLat = coords.lat;
                clubLng = coords.lng;
            }
        }

        return {
            ...club,
            lat: clubLat,
            lng: clubLng,
            distance_km: club.distance_meters
                ? Math.round(club.distance_meters / 100) / 10 // Convert meters to km, round to 1 decimal
                : undefined
        };
    });
}

/**
 * Fallback nearby clubs search (if RPC function not created)
 * Returns clubs with lat, lng, and distance_km fields
 */
async function fallbackNearbyClubsSearch(
    lat: number,
    lng: number,
    radiusKm: number
): Promise<any[]> {
    // This is a simplified version - in production, create the PostGIS RPC function
    const { data: clubs } = await supabase
        .from('clubs')
        .select('*')
        .eq('is_active', true);

    if (!clubs) return [];

    // Filter by distance and add lat/lng to response
    const nearby = clubs
        .map(club => {
            // Parse GeoJSON location
            try {
                const location = typeof club.location === 'string'
                    ? JSON.parse(club.location)
                    : club.location;

                const clubLng = location.coordinates[0];
                const clubLat = location.coordinates[1];

                // Haversine distance calculation
                const distance = calculateDistance(lat, lng, clubLat, clubLng);

                return {
                    ...club,
                    lat: clubLat,
                    lng: clubLng,
                    distance_km: Math.round(distance * 10) / 10 // Round to 1 decimal
                };
            } catch (e) {
                return null;
            }
        })
        .filter(club => club !== null && club.distance_km <= radiusKm)
        .sort((a, b) => a!.distance_km - b!.distance_km);

    return nearby as any[];
}

/**
 * Calculate distance between two points (Haversine formula)
 */
function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371; // Earth's radius in km
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);

    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function toRad(degrees: number): number {
    return degrees * (Math.PI / 180);
}

/**
 * Get all active clubs (no geo filter)
 */
export async function getAllClubs(): Promise<any[]> {
    const { data: clubs, error } = await supabase
        .from('clubs')
        .select('*')
        .eq('is_active', true)
        .order('name', { ascending: true });

    if (error) {
        logger.error('Failed to fetch all clubs', error);
        return [];
    }

    if (!clubs) return [];

    // Parse location to extract lat/lng for map display
    return clubs.map((club: any) => {
        let lat: number | undefined;
        let lng: number | undefined;

        if (club.location) {
            const coords = parseWKBPoint(club.location);
            if (coords) {
                lat = coords.lat;
                lng = coords.lng;
            }
        }

        return { ...club, lat, lng };
    });
}

/**
 * Get club details
 */
export async function getClubDetails(clubId: string): Promise<Club> {
    const { data: club, error } = await supabase
        .from('clubs')
        .select('*')
        .eq('id', clubId)
        .eq('is_active', true)
        .single();

    if (error || !club) {
        throw new NotFoundError('Club not found');
    }

    return club;
}

/**
 * Get courts for a club
 * Note: For mobile app users, only PADEL courts are returned
 */
export async function getClubCourts(clubId: string): Promise<Court[]> {
    const { data: courts, error } = await supabase
        .from('courts')
        .select('*')
        .eq('club_id', clubId)
        .eq('is_active', true)
        .eq('sport', 'PADEL'); // Mobile app only shows PADEL courts

    if (error) {
        logger.error('Failed to fetch courts', error);
        return [];
    }

    return courts || [];
}

/**
 * Enriched slot with pricing info
 */
interface EnrichedSlot extends CourtSlot {
    price_total: number | null;
    currency: string | null;
}

/**
 * Calculate price for a slot using pricing rules (specificity-based matching).
 * Rules: court+weekday > court > weekday > any. Hourly rate prorated by duration.
 */
/**
 * Calculate price for a slot using pricing rules (specificity-based matching).
 * Rules: court+weekday > court > weekday > any. Hourly rate prorated by duration.
 *
 * @param timezone - If provided, extract weekday/time in this timezone (for correct
 *   matching against club-local pricing rules). Otherwise uses server-local time.
 */
function calculatePriceFromRules(
    rules: Array<{ court_id: string | null; weekday: number | null; start_time: string; end_time: string; price_total: number; currency: string }>,
    courtId: string,
    startAt: string,
    endAt: string,
    timezone?: string
): { amount: number; currency: string } | null {
    const startDate = new Date(startAt);

    let weekday: number;
    let timeOfDay: string;

    if (timezone) {
        // Extract weekday and time-of-day in the club's local timezone
        const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: timezone,
            weekday: 'short',
            hour: '2-digit', minute: '2-digit', second: '2-digit',
            hour12: false,
        });
        const parts = formatter.formatToParts(startDate);
        const getVal = (type: string) => parts.find(p => p.type === type)?.value || '0';

        const dayStr = getVal('weekday');
        const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
        weekday = dayMap[dayStr] ?? startDate.getUTCDay();

        const h = parseInt(getVal('hour')) % 24; // handle '24' edge case
        const m = parseInt(getVal('minute'));
        const s = parseInt(getVal('second'));
        timeOfDay = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    } else {
        weekday = startDate.getDay();
        timeOfDay = startDate.toTimeString().substring(0, 8); // HH:MM:SS
    }

    // Filter matching rules
    const matching = rules.filter(r => {
        if (r.court_id !== null && r.court_id !== courtId) return false;
        if (r.weekday !== null && r.weekday !== weekday) return false;
        if (r.start_time > timeOfDay) return false;
        if (r.end_time < timeOfDay) return false;
        return true;
    });

    if (matching.length === 0) return null;

    // Sort by specificity (most specific first)
    matching.sort((a, b) => {
        const scoreA = (a.court_id ? 2 : 0) + (a.weekday !== null ? 1 : 0);
        const scoreB = (b.court_id ? 2 : 0) + (b.weekday !== null ? 1 : 0);
        return scoreB - scoreA;
    });

    const rule = matching[0];

    // Calculate duration in hours from slot times
    const endDate = new Date(endAt);
    const durationMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
    const hours = durationMinutes / 60;

    return {
        amount: Math.round(rule.price_total * hours),
        currency: rule.currency,
    };
}

/**
 * Get available slots for a court, enriched with pricing
 */
export async function getCourtSlots(
    courtId: string,
    from: string,
    to: string
): Promise<EnrichedSlot[]> {
    const { data: slots, error } = await supabase
        .from('court_slots')
        .select('*')
        .eq('court_id', courtId)
        .eq('status', 'AVAILABLE')
        .gte('start_at', from)
        .lte('start_at', to)
        .order('start_at', { ascending: true });

    if (error) {
        logger.error('Failed to fetch slots', error);
        return [];
    }

    if (!slots || slots.length === 0) return [];

    // Look up court → club_id
    const { data: court } = await supabase
        .from('courts')
        .select('club_id')
        .eq('id', courtId)
        .single();

    if (!court) {
        // Return slots without pricing if court not found
        return slots.map(s => ({ ...s, price_total: null, currency: null }));
    }

    // Fetch pricing rules for the club (single query)
    const { data: rules } = await supabase
        .from('pricing_rules')
        .select('court_id, weekday, start_time, end_time, price_total, currency')
        .eq('club_id', court.club_id);

    const pricingRules = (rules || []) as Array<{
        court_id: string | null;
        weekday: number | null;
        start_time: string;
        end_time: string;
        price_total: number;
        currency: string;
    }>;

    // Enrich each slot with calculated price
    return slots.map(slot => {
        const price = calculatePriceFromRules(pricingRules, courtId, slot.start_at, slot.end_at);
        return {
            ...slot,
            price_total: price?.amount ?? null,
            currency: price?.currency ?? null,
        };
    });
}

// ─── Availability Endpoint ───────────────────────────────────────────────────

interface CourtAvailabilityInfo {
    court_id: string;
    court_name: string;
    court_type: string;
    available: boolean;
    price_total: number | null;
    currency: string | null;
}

interface AvailabilitySlot {
    start_at: string;
    end_at: string;
    time_label: string;
    is_available: boolean;
    available_courts: number;
    total_courts: number;
    min_price: number | null;
    max_price: number | null;
    currency: string | null;
    courts: CourtAvailabilityInfo[];
}

interface ClubAvailabilityResponse {
    club_id: string;
    date: string;
    duration: number;
    slot_durations: number[];
    courts: Array<{ id: string; name: string; type: string }>;
    slots: AvailabilitySlot[];
}

function parseTimeToMinutes(timeStr: string): number {
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + (m || 0);
}

function timesOverlap(a0: number, a1: number, b0: number, b1: number): boolean {
    return a0 < b1 && b0 < a1;
}

/**
 * Build an ISO timestamp string for a given date and local minutes offset.
 *
 * IMPORTANT: The existing codebase stores booking times as local-time-as-UTC
 * (e.g., 15:00 Athens → "T15:00:00.000Z"). This function matches that convention
 * so that overlap checks between generated slots and stored bookings work correctly.
 */
function buildTimestamp(dateStr: string, minutes: number, _timezone: string): string {
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    // Parse as local time (no timezone suffix) so it goes through the same
    // server-timezone interpretation as admin booking creation, then convert to UTC.
    return new Date(`${dateStr}T${hh}:${mm}:00`).toISOString();
}

/**
 * Get dynamic slot availability for a club on a given date with a given duration.
 * Generates time slots from operating hours, checks against bookings/holds.
 */
export async function getClubAvailability(
    clubId: string,
    date: string,        // YYYY-MM-DD
    duration: number     // minutes
): Promise<ClubAvailabilityResponse> {
    // 1. Validate club
    const { data: club, error: clubError } = await supabase
        .from('clubs')
        .select('*')
        .eq('id', clubId)
        .eq('is_active', true)
        .single();

    if (clubError || !club) {
        throw new NotFoundError('Club not found');
    }

    const typedClub = club as Club;

    // Validate duration against club's allowed durations
    if (!typedClub.slot_durations.includes(duration as SlotDuration)) {
        throw new BadRequestError(
            `Invalid duration. Club supports: ${typedClub.slot_durations.join(', ')} minutes`
        );
    }

    // 2. Get operating hours for the weekday
    const dateObj = new Date(date + 'T12:00:00Z'); // noon to avoid timezone date shift
    const weekday = dateObj.getUTCDay(); // 0=Sun

    const { data: hoursData } = await supabase
        .from('club_open_hours')
        .select('*')
        .eq('club_id', clubId)
        .eq('weekday', weekday);

    const hours = (hoursData || []) as ClubOpenHours[];
    if (hours.length === 0) {
        // Club closed on this day
        return {
            club_id: clubId,
            date,
            duration,
            slot_durations: typedClub.slot_durations,
            courts: [],
            slots: [],
        };
    }

    // 3. Get active PADEL courts
    const courts = await getClubCourts(clubId);
    if (courts.length === 0) {
        return {
            club_id: clubId,
            date,
            duration,
            slot_durations: typedClub.slot_durations,
            courts: [],
            slots: [],
        };
    }

    // 4. Generate time slots from operating hours
    // Single duration: step = duration (no overlaps, sequential slots)
    // Multiple durations: step = 30 min (flexibility for different lengths)
    const step = typedClub.slot_durations.length === 1 ? duration : 30;
    const slotStartMinutes: number[] = [];
    for (const h of hours) {
        const openMin = parseTimeToMinutes(h.open_time);
        const closeMin = parseTimeToMinutes(h.close_time);
        for (let m = openMin; m + duration <= closeMin; m += step) {
            slotStartMinutes.push(m);
        }
    }

    // Deduplicate and sort
    const uniqueStarts = [...new Set(slotStartMinutes)].sort((a, b) => a - b);
    if (uniqueStarts.length === 0) {
        return {
            club_id: clubId,
            date,
            duration,
            slot_durations: typedClub.slot_durations,
            courts: courts.map(c => ({ id: c.id, name: c.name, type: c.type })),
            slots: [],
        };
    }

    // 5. Build UTC timestamps for the date range to query bookings
    const timezone = typedClub.timezone || 'Europe/Athens';
    const dayStartUtc = buildTimestamp(date, uniqueStarts[0], timezone);
    const dayEndUtc = buildTimestamp(date, uniqueStarts[uniqueStarts.length - 1] + duration, timezone);

    // 6. Fetch bookings that overlap the day window (overlap = start < windowEnd AND end > windowStart)
    const courtIds = courts.map(c => c.id);
    const { data: bookings } = await supabase
        .from('bookings')
        .select('court_id, start_at, end_at, status')
        .in('court_id', courtIds)
        .in('status', ['CONFIRMED', 'PENDING_PAYMENT'])
        .lt('start_at', dayEndUtc)
        .gt('end_at', dayStartUtc);

    // 7. Also check court_slots for HELD slots with unexpired holds (same overlap logic)
    const now = new Date().toISOString();
    const { data: heldSlots } = await supabase
        .from('court_slots')
        .select('court_id, start_at, end_at, status, hold_expires_at')
        .in('court_id', courtIds)
        .eq('status', 'HELD')
        .gte('hold_expires_at', now)
        .lt('start_at', dayEndUtc)
        .gt('end_at', dayStartUtc);

    // Combine into a blockers list
    const blockers = [
        ...(bookings || []).map(b => ({
            court_id: b.court_id,
            start_min: 0, end_min: 0, // filled below
            start_at: b.start_at,
            end_at: b.end_at,
        })),
        ...(heldSlots || []).map(s => ({
            court_id: s.court_id,
            start_min: 0, end_min: 0,
            start_at: s.start_at,
            end_at: s.end_at,
        })),
    ];

    // 8. Fetch pricing rules
    const { data: rules } = await supabase
        .from('pricing_rules')
        .select('court_id, weekday, start_time, end_time, price_total, currency')
        .eq('club_id', clubId);

    const pricingRules = (rules || []) as Array<{
        court_id: string | null;
        weekday: number | null;
        start_time: string;
        end_time: string;
        price_total: number;
        currency: string;
    }>;

    // 9. Filter out past slots if date is today
    // Since we store local-as-UTC, compare slot's local minutes against current local time
    const nowDate = new Date();
    const todayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }); // en-CA → YYYY-MM-DD
    const todayStr = todayFormatter.format(nowDate);
    const isToday = date === todayStr;

    let nowLocalMinutes = 0;
    if (isToday) {
        const timeFmt = new Intl.DateTimeFormat('en-US', {
            timeZone: timezone,
            hour: '2-digit', minute: '2-digit',
            hour12: false,
        });
        const timeParts = timeFmt.formatToParts(nowDate);
        const nowH = parseInt(timeParts.find(p => p.type === 'hour')?.value || '0') % 24;
        const nowM = parseInt(timeParts.find(p => p.type === 'minute')?.value || '0');
        nowLocalMinutes = nowH * 60 + nowM;
    }

    // 10. Build the response
    const resultSlots: AvailabilitySlot[] = [];

    for (const startMin of uniqueStarts) {
        const endMin = startMin + duration;
        const startUtc = buildTimestamp(date, startMin, timezone);
        const endUtc = buildTimestamp(date, endMin, timezone);

        // Filter past slots for today (compare local minutes directly)
        if (isToday && startMin <= nowLocalMinutes) {
            continue;
        }

        const hh = String(Math.floor(startMin / 60)).padStart(2, '0');
        const mm = String(startMin % 60).padStart(2, '0');
        const timeLabel = `${hh}:${mm}`;

        const courtInfos: CourtAvailabilityInfo[] = [];

        for (const court of courts) {
            // Check if any blocker overlaps this court+time
            const startMs = new Date(startUtc).getTime();
            const endMs = new Date(endUtc).getTime();

            const isBlocked = blockers.some(b =>
                b.court_id === court.id &&
                new Date(b.start_at).getTime() < endMs &&
                new Date(b.end_at).getTime() > startMs
            );

            // Calculate price — timestamps are local-as-UTC, so server-local getDay()/toTimeString() match
            const price = calculatePriceFromRules(pricingRules, court.id, startUtc, endUtc);

            courtInfos.push({
                court_id: court.id,
                court_name: court.name,
                court_type: court.type,
                available: !isBlocked,
                price_total: price?.amount ?? null,
                currency: price?.currency ?? null,
            });
        }

        const availableCourts = courtInfos.filter(c => c.available);
        const availablePrices = availableCourts
            .map(c => c.price_total)
            .filter((p): p is number => p !== null);

        resultSlots.push({
            start_at: startUtc,
            end_at: endUtc,
            time_label: timeLabel,
            is_available: availableCourts.length > 0,
            available_courts: availableCourts.length,
            total_courts: courts.length,
            min_price: availablePrices.length > 0 ? Math.min(...availablePrices) : null,
            max_price: availablePrices.length > 0 ? Math.max(...availablePrices) : null,
            currency: availablePrices.length > 0 ? (availableCourts[0].currency || 'EUR') : null,
            courts: courtInfos,
        });
    }

    return {
        club_id: clubId,
        date,
        duration,
        slot_durations: typedClub.slot_durations,
        courts: courts.map(c => ({ id: c.id, name: c.name, type: c.type })),
        slots: resultSlots,
    };
}
