import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/errors';
import * as discoveryService from './discovery.service';

const router = Router();

const nearbyClubsSchema = z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    radius_km: z.number().min(1).max(100).optional()
});

const slotsQuerySchema = z.object({
    from: z.string().datetime(),
    to: z.string().datetime()
});

/**
 * GET /clubs
 * Get all active clubs (no geo filter)
 */
router.get('/clubs', asyncHandler(async (req, res) => {
    const clubs = await discoveryService.getAllClubs();

    res.json({
        success: true,
        clubs
    });
}));

/**
 * GET /clubs/nearby
 * Find clubs within radius using PostGIS
 */
router.get('/clubs/nearby', asyncHandler(async (req, res) => {
    const { lat, lng, radius_km } = nearbyClubsSchema.parse({
        lat: parseFloat(req.query.lat as string),
        lng: parseFloat(req.query.lng as string),
        radius_km: req.query.radius_km ? parseFloat(req.query.radius_km as string) : undefined
    });

    const clubs = await discoveryService.findNearbyClubs(lat, lng, radius_km);

    res.json({
        success: true,
        clubs
    });
}));

/**
 * GET /clubs/:id/availability
 * Get dynamic slot availability for a club
 */
router.get('/clubs/:id/availability', asyncHandler(async (req, res) => {
    const dateSchema = z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
        duration: z.coerce.number().int().min(30).max(180),
    });

    const { date, duration } = dateSchema.parse(req.query);

    const availability = await discoveryService.getClubAvailability(
        req.params.id,
        date,
        duration
    );

    res.json({
        success: true,
        ...availability,
    });
}));

/**
 * GET /clubs/:id
 * Get club details
 */
router.get('/clubs/:id', asyncHandler(async (req, res) => {
    const club = await discoveryService.getClubDetails(req.params.id);

    res.json({
        success: true,
        club
    });
}));

/**
 * GET /clubs/:id/courts
 * Get courts for a club
 */
router.get('/clubs/:id/courts', asyncHandler(async (req, res) => {
    const courts = await discoveryService.getClubCourts(req.params.id);

    res.json({
        success: true,
        courts
    });
}));

/**
 * GET /courts/:id/slots
 * Get available slots for a court
 */
router.get('/courts/:id/slots', asyncHandler(async (req, res) => {
    const { from, to } = slotsQuerySchema.parse(req.query);

    const slots = await discoveryService.getCourtSlots(req.params.id, from, to);

    res.json({
        success: true,
        slots
    });
}));

export default router;
