import supabase from '../db/client';
import { Club, Court, CourtSlot } from '../types/database';
import { NotFoundError } from '../utils/errors';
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
 * Get available slots for a court
 */
export async function getCourtSlots(
    courtId: string,
    from: string,
    to: string
): Promise<CourtSlot[]> {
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

    return slots || [];
}
