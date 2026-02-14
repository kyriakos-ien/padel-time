import { Router, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/errors';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import * as matchResultService from './match-results.service';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Note: Event-specific routes (/events/:id/match-results, /events/:id/match-result) 
// are now in events.controller.ts to avoid route conflicts

/**
 * POST /match-results/:id/confirm
 * Confirm a submitted match result (opponent only)
 */
router.post('/:id/confirm', asyncHandler(async (req: AuthRequest, res: Response) => {
    const matchResultId = req.params.id;

    const matchResult = await matchResultService.confirmMatchResult(
        req.userId!,
        matchResultId
    );

    res.json({
        success: true,
        match_result: matchResult
    });
}));

/**
 * GET /match-results/:id
 * Get specific match result details (participants only)
 */
router.get('/:id', asyncHandler(async (req: AuthRequest, res: Response) => {
    const matchResultId = req.params.id;

    const matchResult = await matchResultService.getMatchResult(
        matchResultId,
        req.userId!
    );

    res.json({
        success: true,
        match_result: matchResult
    });
}));

export default router;
