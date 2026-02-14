import { useMemo, useState, useCallback } from 'react';
import BookingSlot from './BookingSlot';
import { generateTimeSlots, getSlotPosition } from '../../utils/date';
import { cn } from '../../utils/cn';
import { PadelRacketIcon, TennisRacketIcon } from '../icons/SportIcons';
import type { Court, CalendarBooking, SlotDuration } from '../../types';

interface CourtColumnProps {
  court: Court;
  bookings: CalendarBooking[];
  startHour?: number;
  endHour?: number;
  slotDurations?: SlotDuration[];
  onSlotClick: (time: string, duration?: number) => void;
  onBookingClick: (booking: CalendarBooking) => void;
  onDragStart: (booking: CalendarBooking) => void;
  onDrop: (courtId: string, time: string) => void;
  isDragging: boolean;
}

const ROW_HEIGHT = 48;

export default function CourtColumn({
  court,
  bookings,
  startHour = 9,
  endHour = 23,
  slotDurations = [90],
  onSlotClick,
  onBookingClick,
  onDragStart,
  onDrop,
  isDragging,
}: CourtColumnProps) {
  const timeSlots = useMemo(() => generateTimeSlots(startHour, endHour), [startHour, endHour]);
  const [dropTargetTime, setDropTargetTime] = useState<string | null>(null);

  // Drag-to-select state
  const [selectStartIndex, setSelectStartIndex] = useState<number | null>(null);
  const [selectCurrentIndex, setSelectCurrentIndex] = useState<number | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);

  const isSlotBooked = useCallback((minutes: number): boolean => {
    return bookings.some((booking) => {
      // Only consider confirmed or pending bookings as blocking
      if (booking.status !== 'CONFIRMED' && booking.status !== 'PENDING_PAYMENT') {
        return false;
      }
      const bookingStart = new Date(booking.start_at);
      const bookingEnd = new Date(booking.end_at);
      const bookingStartMinutes = bookingStart.getHours() * 60 + bookingStart.getMinutes();
      const bookingEndMinutes = bookingEnd.getHours() * 60 + bookingEnd.getMinutes();
      return minutes >= bookingStartMinutes && minutes < bookingEndMinutes;
    });
  }, [bookings]);

  // Check if a range of slots is available (not booked)
  const isRangeAvailable = useCallback((startIdx: number, endIdx: number): boolean => {
    for (let i = startIdx; i <= endIdx; i++) {
      if (isSlotBooked(timeSlots[i].minutes)) {
        return false;
      }
    }
    return true;
  }, [timeSlots, isSlotBooked]);

  // Snap duration to nearest valid slot duration
  const snapToValidDuration = useCallback((rawMinutes: number): number => {
    // Find the closest valid duration
    let closest = slotDurations[0];
    let minDiff = Math.abs(rawMinutes - closest);

    for (const duration of slotDurations) {
      const diff = Math.abs(rawMinutes - duration);
      if (diff < minDiff) {
        minDiff = diff;
        closest = duration;
      }
    }

    return closest;
  }, [slotDurations]);

  // Calculate selection info
  const selectionInfo = useMemo(() => {
    if (selectStartIndex === null || selectCurrentIndex === null) return null;

    const startIdx = Math.min(selectStartIndex, selectCurrentIndex);
    const endIdx = Math.max(selectStartIndex, selectCurrentIndex);
    const rawMinutes = (endIdx - startIdx + 1) * 30;
    const snappedDuration = snapToValidDuration(rawMinutes);
    const snappedSlots = Math.ceil(snappedDuration / 30);
    const actualEndIdx = Math.min(startIdx + snappedSlots - 1, timeSlots.length - 1);

    return {
      startIdx,
      endIdx: actualEndIdx,
      startTime: timeSlots[startIdx].time,
      duration: snappedDuration,
      isValid: isRangeAvailable(startIdx, actualEndIdx),
    };
  }, [selectStartIndex, selectCurrentIndex, timeSlots, snapToValidDuration, isRangeAvailable]);

  const handleMouseDown = (index: number, minutes: number) => {
    if (isSlotBooked(minutes) || isDragging) return;
    setSelectStartIndex(index);
    setSelectCurrentIndex(index);
    setIsSelecting(true);
  };

  const handleMouseEnter = (index: number) => {
    if (!isSelecting) return;
    setSelectCurrentIndex(index);
  };

  const handleMouseUp = () => {
    if (isSelecting && selectionInfo && selectionInfo.isValid) {
      onSlotClick(selectionInfo.startTime, selectionInfo.duration);
    }
    setIsSelecting(false);
    setSelectStartIndex(null);
    setSelectCurrentIndex(null);
  };

  const handleDragOver = (e: React.DragEvent, time: string, minutes: number) => {
    e.preventDefault();
    if (!isSlotBooked(minutes)) {
      e.dataTransfer.dropEffect = 'move';
      setDropTargetTime(time);
    }
  };

  const handleDragLeave = () => {
    setDropTargetTime(null);
  };

  const handleDrop = (e: React.DragEvent, time: string) => {
    e.preventDefault();
    setDropTargetTime(null);
    onDrop(court.id, time);
  };

  // Check if slot is in current selection
  const isSlotInSelection = (index: number): boolean => {
    if (!selectionInfo) return false;
    return index >= selectionInfo.startIdx && index <= selectionInfo.endIdx;
  };

  return (
    <div
      className={cn(
        "flex-1 min-w-[150px] border-r border-border last:border-r-0 transition-colors select-none",
        isDragging && "bg-primary/5"
      )}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => {
        if (isSelecting) {
          handleMouseUp();
        }
      }}
    >
      {/* Court Header */}
      <div className="h-14 px-3 flex items-center justify-center gap-2 border-b border-border bg-background-secondary sticky top-0 z-10">
        <div className={cn(
          "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
          court.sport === 'PADEL' ? "bg-primary/10 text-primary" : "bg-secondary/10 text-secondary"
        )}>
          {court.sport === 'PADEL' ? (
            <PadelRacketIcon className="w-4 h-4" />
          ) : (
            <TennisRacketIcon className="w-4 h-4" />
          )}
        </div>
        <div className="min-w-0">
          <div className="font-medium text-text text-sm truncate">{court.name}</div>
          <div className="text-xs text-text-tertiary">
            {court.type === 'INDOOR' ? 'Indoor' : 'Outdoor'}
          </div>
        </div>
      </div>

      {/* Time Slots */}
      <div className="relative">
        {timeSlots.map((slot, index) => {
          const booked = isSlotBooked(slot.minutes);
          const isDropTarget = dropTargetTime === slot.time && !booked;
          const inSelection = isSlotInSelection(index);
          const isSelectionStart = selectionInfo && index === selectionInfo.startIdx;

          return (
            <div
              key={slot.time}
              className={cn(
                "h-12 border-b border-border-light transition-colors",
                !booked && !isSelecting && "hover:bg-primary/5 cursor-pointer",
                !booked && isSelecting && "cursor-ns-resize",
                isDropTarget && "bg-primary/20 ring-2 ring-primary ring-inset",
                inSelection && selectionInfo?.isValid && "bg-primary/20",
                inSelection && !selectionInfo?.isValid && "bg-error/20"
              )}
              onMouseDown={() => handleMouseDown(index, slot.minutes)}
              onMouseEnter={() => handleMouseEnter(index)}
              onDragOver={(e) => handleDragOver(e, slot.time, slot.minutes)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => !booked && handleDrop(e, slot.time)}
            >
              {/* Selection duration indicator */}
              {isSelectionStart && selectionInfo && (
                <div className="absolute left-1/2 -translate-x-1/2 top-1 z-20 px-2 py-0.5 bg-primary text-white text-xs font-medium rounded">
                  {selectionInfo.duration} min
                </div>
              )}
              {/* Hover hint when not selecting */}
              {!booked && !isSelecting && !inSelection && (
                <div className="h-full flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                  <span className="text-xs text-primary font-medium">+ {slot.time}</span>
                </div>
              )}
            </div>
          );
        })}

        {/* Booking overlays */}
        {bookings.map((booking) => {
          const startTime = new Date(booking.start_at);
          const endTime = new Date(booking.end_at);
          const durationMinutes = (endTime.getTime() - startTime.getTime()) / (1000 * 60);
          return (
            <BookingSlot
              key={booking.id}
              booking={booking}
              style={getSlotPosition(booking.start_at, durationMinutes, ROW_HEIGHT, startHour)}
              onClick={() => onBookingClick(booking)}
              onDragStart={onDragStart}
            />
          );
        })}
      </div>
    </div>
  );
}
