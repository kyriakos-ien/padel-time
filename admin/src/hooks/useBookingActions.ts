import { useCallback } from 'react';
import { createManualBooking, cancelBooking, updateBooking } from '../api/bookings';
import { toast } from '../store/toast';
import { formatDate } from '../utils/date';
import type { CalendarBooking } from '../types';

interface UseBookingActionsOptions {
  clubId: string | undefined;
  date: Date;
  bookings: CalendarBooking[];
  onSuccess: () => void;
}

export function useBookingActions({ clubId, date, bookings, onSuccess }: UseBookingActionsOptions) {
  const handleCreateBooking = useCallback(async (data: {
    court_id: string;
    start_at: string;
    duration_minutes: number;
    customer_name: string;
    customer_phone: string;
    notes?: string;
  }) => {
    if (!clubId) return;

    try {
      await createManualBooking(clubId, data);
      onSuccess();
      toast.success('Booking created');
    } catch {
      toast.error('Failed to create booking');
    }
  }, [clubId, onSuccess]);

  const handleCancelBooking = useCallback(async (bookingId: string) => {
    try {
      await cancelBooking(bookingId);
      onSuccess();
      toast.success('Booking cancelled');
    } catch {
      toast.error('Failed to cancel booking');
    }
  }, [onSuccess]);

  const handleMoveBooking = useCallback(async (bookingId: string, newCourtId: string, newTime: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) return;

    const bookingStart = new Date(booking.start_at);
    const bookingEnd = new Date(booking.end_at);
    const bookingDuration = (bookingEnd.getTime() - bookingStart.getTime()) / (1000 * 60);

    const targetBookings = bookings.filter((b) => b.court_id === newCourtId && b.id !== bookingId);
    const newStartMinutes = parseInt(newTime.split(':')[0]) * 60 + parseInt(newTime.split(':')[1]);
    const newEndMinutes = newStartMinutes + bookingDuration;

    const hasConflict = targetBookings.some((b) => {
      const bStart = new Date(b.start_at);
      const bEnd = new Date(b.end_at);
      const bStartMinutes = bStart.getHours() * 60 + bStart.getMinutes();
      const bEndMinutes = bEnd.getHours() * 60 + bEnd.getMinutes();
      return (newStartMinutes < bEndMinutes && newEndMinutes > bStartMinutes);
    });

    if (hasConflict) {
      toast.error('Cannot move booking: time slot is already occupied');
      return;
    }

    const dateStr = formatDate(date);
    const newStartAt = `${dateStr}T${newTime}:00`;

    try {
      await updateBooking(bookingId, {
        court_id: newCourtId,
        start_at: newStartAt,
      });
      onSuccess();
    } catch {
      toast.error('Failed to move booking');
    }
  }, [bookings, date, onSuccess]);

  return { handleCreateBooking, handleCancelBooking, handleMoveBooking };
}
