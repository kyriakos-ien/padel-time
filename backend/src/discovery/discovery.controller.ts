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
