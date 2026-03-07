import { randomUUID } from 'crypto';
import { logger } from '../utils/logger';
import { BadRequestError } from '../utils/errors';

// Places API (New) endpoints
const AUTOCOMPLETE_URL = 'https://places.googleapis.com/v1/places:autocomplete';
const PLACE_DETAILS_URL = 'https://places.googleapis.com/v1/places';

// European country codes where PadelTime operates (max 15 allowed)
const INCLUDED_COUNTRIES = [
    'es', 'pt', 'fr', 'it', 'de', 'nl', 'be', 'se', 'dk',
    'no', 'fi', 'at', 'ch', 'gb', 'gr',
];

// In-memory session tokens for Google billing optimization
const sessionTokens = new Map<string, number>();

// Clean up expired tokens every 5 minutes
setInterval(() => {
    const now = Date.now();
    for (const [token, createdAt] of sessionTokens) {
        if (now - createdAt > 5 * 60 * 1000) {
            sessionTokens.delete(token);
        }
    }
}, 5 * 60 * 1000);

export function generateSessionToken(): string {
    const token = randomUUID();
    sessionTokens.set(token, Date.now());
    return token;
}

function consumeSessionToken(token: string): void {
    sessionTokens.delete(token);
}

export interface PlacePrediction {
    place_id: string;
    description: string;
    structured_formatting: {
        main_text: string;
        secondary_text: string;
    };
}

export interface PlaceDetails {
    address: string;
    city: string;
    postal_code: string;
    country: string;
    latitude: number;
    longitude: number;
    formatted_address: string;
}

export async function getAutocomplete(
    input: string,
    sessionToken: string
): Promise<PlacePrediction[]> {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
        logger.warn('GOOGLE_MAPS_API_KEY not set — Places autocomplete unavailable');
        return [];
    }

    try {
        const response = await fetch(AUTOCOMPLETE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': apiKey,
            },
            body: JSON.stringify({
                input,
                sessionToken,
                includedRegionCodes: INCLUDED_COUNTRIES,
            }),
        });

        const data = await response.json() as {
            suggestions?: Array<{
                placePrediction?: {
                    placeId: string;
                    text: { text: string };
                    structuredFormat?: {
                        mainText: { text: string };
                        secondaryText: { text: string };
                    };
                };
            }>;
            error?: { message: string; status: string };
        };

        if (data.error) {
            logger.warn(`Places autocomplete error: ${data.error.status} - ${data.error.message}`);
            return [];
        }

        return (data.suggestions || [])
            .filter((s) => s.placePrediction)
            .map((s) => {
                const p = s.placePrediction!;
                return {
                    place_id: p.placeId,
                    description: p.text.text,
                    structured_formatting: {
                        main_text: p.structuredFormat?.mainText?.text || p.text.text,
                        secondary_text: p.structuredFormat?.secondaryText?.text || '',
                    },
                };
            });
    } catch (err) {
        logger.error('Places autocomplete request failed', err);
        return [];
    }
}

export async function getPlaceDetails(
    placeId: string,
    sessionToken: string
): Promise<PlaceDetails> {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
        throw new BadRequestError('Google Maps API key not configured');
    }

    // Consume session token (billing: autocomplete + details = 1 session)
    consumeSessionToken(sessionToken);

    try {
        const url = `${PLACE_DETAILS_URL}/${placeId}`;
        const response = await fetch(url, {
            headers: {
                'X-Goog-Api-Key': apiKey,
                'X-Goog-FieldMask': 'addressComponents,location,formattedAddress',
                'X-Goog-Session-Token': sessionToken,
            },
        });

        const data = await response.json() as {
            addressComponents?: Array<{
                longText: string;
                shortText: string;
                types: string[];
            }>;
            location?: { latitude: number; longitude: number };
            formattedAddress?: string;
            error?: { message: string; status: string };
        };

        if (data.error || !data.location) {
            throw new BadRequestError(`Place details failed: ${data.error?.message || 'no location'}`);
        }

        const components = data.addressComponents || [];

        const getComponent = (type: string): string => {
            const comp = components.find((c) => c.types.includes(type));
            return comp?.longText || '';
        };

        const streetNumber = getComponent('street_number');
        const route = getComponent('route');
        const address = [route, streetNumber].filter(Boolean).join(' ');

        return {
            address: address || data.formattedAddress?.split(',')[0] || '',
            city: getComponent('locality') || getComponent('administrative_area_level_2') || '',
            postal_code: getComponent('postal_code').replace(/\s/g, ''),
            country: getComponent('country'),
            latitude: data.location.latitude,
            longitude: data.location.longitude,
            formatted_address: data.formattedAddress || '',
        };
    } catch (err) {
        if (err instanceof BadRequestError) throw err;
        logger.error('Place details request failed', err);
        throw new BadRequestError('Failed to fetch place details');
    }
}
