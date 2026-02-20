import { logger } from './logger';

interface GeocodingResult {
    latitude: number;
    longitude: number;
    formatted_address: string;
}

/**
 * Geocode an address string into lat/lng coordinates using Google Maps Geocoding API.
 * Returns null if geocoding fails (missing API key, no results, network error).
 */
export async function geocodeAddress(
    address: string,
    city: string,
    country: string
): Promise<GeocodingResult | null> {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
        logger.warn('GOOGLE_MAPS_API_KEY not set — skipping geocoding');
        return null;
    }

    const query = [address, city, country].filter(Boolean).join(', ');
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&key=${encodeURIComponent(apiKey)}`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            logger.error(`Geocoding API HTTP error: ${response.status}`);
            return null;
        }

        const data = await response.json();

        if (data.status !== 'OK' || !data.results?.length) {
            logger.warn(`Geocoding returned no results for "${query}" (status: ${data.status})`);
            return null;
        }

        const result = data.results[0];
        const { lat, lng } = result.geometry.location;

        logger.info(`Geocoded "${query}" → ${lat}, ${lng}`);

        return {
            latitude: lat,
            longitude: lng,
            formatted_address: result.formatted_address,
        };
    } catch (err) {
        logger.error('Geocoding request failed', err);
        return null;
    }
}
