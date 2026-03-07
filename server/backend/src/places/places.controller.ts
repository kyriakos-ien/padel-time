import { Router, Response } from 'express';
import { z } from 'zod';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { BadRequestError, asyncHandler } from '../utils/errors';
import * as placesService from './places.service';

const router = Router();

// All places routes require authentication
router.use(authenticate);

/**
 * GET /places/session-token
 * Generate a new session token for Places autocomplete billing optimization
 */
router.get('/session-token', asyncHandler(async (_req: AuthRequest, res: Response) => {
    const token = placesService.generateSessionToken();
    res.json({ session_token: token });
}));

const autocompleteSchema = z.object({
    input: z.string().min(2).max(200),
    session_token: z.string().uuid(),
});

/**
 * GET /places/autocomplete?input=...&session_token=...
 * Proxy to Google Places Autocomplete
 */
router.get('/autocomplete', asyncHandler(async (req: AuthRequest, res: Response) => {
    const parsed = autocompleteSchema.safeParse(req.query);
    if (!parsed.success) {
        throw new BadRequestError(parsed.error.errors[0].message);
    }

    const { input, session_token } = parsed.data;
    const predictions = await placesService.getAutocomplete(input, session_token);
    res.json({ predictions });
}));

const detailsSchema = z.object({
    place_id: z.string().min(1),
    session_token: z.string().uuid(),
});

/**
 * GET /places/details?place_id=...&session_token=...
 * Proxy to Google Place Details
 */
router.get('/details', asyncHandler(async (req: AuthRequest, res: Response) => {
    const parsed = detailsSchema.safeParse(req.query);
    if (!parsed.success) {
        throw new BadRequestError(parsed.error.errors[0].message);
    }

    const { place_id, session_token } = parsed.data;
    const details = await placesService.getPlaceDetails(place_id, session_token);
    res.json(details);
}));

export default router;
