import { useMemo, useState } from 'react';
import CourtColumn from './CourtColumn';
import { generateTimeSlots } from '../../utils/date';
import type { Court, CalendarBooking, SlotDuration } from '../../types';

interface CalendarGridProps {
  courts: Court[];
  bookings: CalendarBooking[];
  startHour?: number;
  endHour?: number;
  slotDurations?: SlotDuration[];
  onSlotClick: (courtId: string, time: string, duration?: number) => void;
  onBookingClick: (booking: CalendarBooking) => void;
  onMoveBooking: (bookingId: string, newCourtId: string, newTime: string) => void;
  timezone?: string;
}

export default function CalendarGrid({
  courts,
  bookings,
  startHour = 9,
  endHour = 23,
  slotDurations = [90],
  onSlotClick,
  onBookingClick,
  onMoveBooking,
  timezone,
}: CalendarGridProps) {
  const timeSlots = useMemo(() => generateTimeSlots(startHour, endHour), [startHour, endHour]);
  const [draggingBooking, setDraggingBooking] = useState<CalendarBooking | null>(null);

  const getBookingsForCourt = (courtId: string) => {
    return bookings.filter(
      (b) => b.court_id === courtId && b.status !== 'CANCELLED' && b.status !== 'REFUNDED' && b.status !== 'EXPIRED'
    );
  };

  const handleDragStart = (booking: CalendarBooking) => {
    setDraggingBooking(booking);
  };

  const handleDrop = (courtId: string, time: string) => {
    if (draggingBooking) {
      onMoveBooking(draggingBooking.id, courtId, time);
      setDraggingBooking(null);
    }
  };

  const handleDragEnd = () => {
    setDraggingBooking(null);
  };

  if (courts.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white rounded-lg">
        <div className="text-center">
          <p className="text-text-secondary mb-2">No courts configured</p>
          <p className="text-sm text-text-tertiary">Add courts in the Courts section to see them here</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex-1 bg-white rounded-lg border border-border overflow-hidden"
      onDragEnd={handleDragEnd}
    >
      <div className="flex h-full overflow-x-auto">
        {/* Time Column */}
        <div className="w-20 flex-shrink-0 border-r border-border bg-background-secondary">
          <div className="h-14 border-b border-border" />
          {timeSlots.map((slot) => (
            <div
              key={slot.time}
              className="h-12 px-2 flex items-center justify-end border-b border-border-light"
            >
              <span className="text-xs text-text-secondary font-medium">{slot.time}</span>
            </div>
          ))}
        </div>

        {/* Court Columns */}
        {courts.map((court) => (
          <CourtColumn
            key={court.id}
            court={court}
            bookings={getBookingsForCourt(court.id)}
            startHour={startHour}
            endHour={endHour}
            slotDurations={slotDurations}
            onSlotClick={(time, duration) => onSlotClick(court.id, time, duration)}
            onBookingClick={onBookingClick}
            onDragStart={handleDragStart}
            onDrop={handleDrop}
            isDragging={draggingBooking !== null}
            draggingBookingId={draggingBooking?.id ?? null}
            draggingDurationMinutes={draggingBooking ? (new Date(draggingBooking.end_at).getTime() - new Date(draggingBooking.start_at).getTime()) / 60000 : null}
            timezone={timezone}
          />
        ))}
      </div>
    </div>
  );
}
