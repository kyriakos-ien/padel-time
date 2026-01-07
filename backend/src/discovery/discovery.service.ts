import supabase from '../db/client';
import { Club, Court, CourtSlot } from '../types/database';
import { NotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';

const DEFAULT_RADIUS_KM = parseFloat(process.env.DEFAULT_SEARCH_RADIUS_KM || '20');

/**
 * Find nearby clubs using PostGIS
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

    return data || [];
}

/**
 * Fallback nearby clubs search (if RPC function not created)
 */
async function fallbackNearbyClubsSearch(
    lat: number,
    lng: number,
    radiusKm: number
): Promise<Club[]> {
    // This is a simplified version - in production, create the PostGIS RPC function
    const { data: clubs } = await supabase
        .from('clubs')
        .select('*')
        .eq('is_active', true);

    if (!clubs) return [];

    // Filter by distance (simplified - use PostGIS in production)
    const nearby = clubs.filter(club => {
        // Parse GeoJSON location
        try {
            const location = typeof club.location === 'string'
                ? JSON.parse(club.location)
                : club.location;

            const clubLng = location.coordinates[0];
            const clubLat = location.coordinates[1];

            // Haversine distance calculation
            const distance = calculateDistance(lat, lng, clubLat, clubLng);
            return distance <= radiusKm;
        } catch (e) {
            return false;
        }
    });

    return nearby;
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
 */
export async function getClubCourts(clubId: string): Promise<Court[]> {
    const { data: courts, error } = await supabase
        .from('courts')
        .select('*')
        .eq('club_id', clubId)
        .eq('is_active', true);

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
