import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/errors';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import * as bookingService from './bookings.service';

const router = Router();

// All booking routes require authentication
router.use(authenticate);

const createPrivateBookingSchema = z.object({
    slot_id: z.string().uuid()
});

const cancelBookingSchema = z.object({
    booking_id: z.string().uuid()
});

/**
 * POST /bookings/private
 * Create a private booking
 */
router.post('/private', asyncHandler(async (req: AuthRequest, res) => {
    const { slot_id } = createPrivateBookingSchema.parse(req.body);

    const result = await bookingService.createPrivateBooking(
        req.userId!,
        slot_id
    );

    res.json({
        success: true,
        booking: result.booking,
        payment_intent: result.paymentIntent
    });
}));

/**
 * POST /bookings/:id/cancel
 * Cancel a booking
 */
router.post('/:id/cancel', asyncHandler(async (req: AuthRequest, res) => {
    const bookingId = req.params.id;

    const result = await bookingService.cancelBooking(
        req.userId!,
        bookingId
    );

    res.json({
        success: true,
        refund_issued: result.refundIssued,
        refund_amount: result.refundAmount
    });
}));

/**
 * GET /bookings
 * Get user's bookings
 */
router.get('/', asyncHandler(async (req: AuthRequest, res) => {
    const bookings = await bookingService.getUserBookings(req.userId!);

    res.json({
        success: true,
        bookings
    });
}));

export default router;
