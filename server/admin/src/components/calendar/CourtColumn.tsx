import { useMemo, useState, useCallback } from 'react';
import BookingSlot from './BookingSlot';
import { generateTimeSlots, getSlotPosition, getTimeInTimezone } from '../../utils/date';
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
  draggingBookingId: string | null;
  draggingDurationMinutes: number | null;
  timezone?: string;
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
  draggingBookingId,
  draggingDurationMinutes,
  timezone,
}: CourtColumnProps) {
  const timeSlots = useMemo(() => generateTimeSlots(startHour, endHour), [startHour, endHour]);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const draggingSlotCount = draggingDurationMinutes ? Math.ceil(draggingDurationMinutes / 30) : 1;

  // Drag-to-select state
  const [selectStartIndex, setSelectStartIndex] = useState<number | null>(null);
  const [selectCurrentIndex, setSelectCurrentIndex] = useState<number | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);

  const isSlotBooked = useCallback((minutes: number): boolean => {
    return bookings.some((booking) => {
      // Skip the booking being dragged so its original slots become valid drop targets
      if (draggingBookingId && booking.id === draggingBookingId) return false;
      // Only consider confirmed or pending bookings as blocking
      if (booking.status !== 'CONFIRMED' && booking.status !== 'PENDING_PAYMENT') {
        return false;
      }
      const bStart = getTimeInTimezone(new Date(booking.start_at), timezone);
      const bEnd = getTimeInTimezone(new Date(booking.end_at), timezone);
      const bookingStartMinutes = bStart.hours * 60 + bStart.minutes;
      const bookingEndMinutes = bEnd.hours * 60 + bEnd.minutes;
      return minutes >= bookingStartMinutes && minutes < bookingEndMinutes;
    });
  }, [bookings, timezone, draggingBookingId]);

  // Minimum booking duration in 30-min slots
  const minDurationSlots = useMemo(() => Math.ceil(Math.min(...slotDurations) / 30), [slotDurations]);

  // Precompute which slots can fit the minimum booking duration
  const slotCanFitBooking = useMemo(() => {
    return timeSlots.map((slot, index) => {
      if (isSlotBooked(slot.minutes)) return false;
      for (let i = 0; i < minDurationSlots; i++) {
        const checkIdx = index + i;
        if (checkIdx >= timeSlots.length) return false;
        if (isSlotBooked(timeSlots[checkIdx].minutes)) return false;
      }
      return true;
    });
  }, [timeSlots, isSlotBooked, minDurationSlots]);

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

  const handleDragOver = (e: React.DragEvent, index: number, minutes: number) => {
    e.preventDefault();
    let canDrop = true;
    for (let i = 0; i < draggingSlotCount; i++) {
      if (isSlotBooked(minutes + i * 30)) {
        canDrop = false;
        break;
      }
    }
    if (canDrop) {
      e.dataTransfer.dropEffect = 'move';
      setDropTargetIndex(index);
    } else {
      setDropTargetIndex(null);
    }
  };

  const handleDragLeave = () => {
    setDropTargetIndex(null);
  };

  const handleDrop = (e: React.DragEvent, time: string) => {
    e.preventDefault();
    setDropTargetIndex(null);
    onDrop(court.id, time);
  };

  const isSlotInDropTarget = (index: number): boolean => {
    if (dropTargetIndex === null) return false;
    return index >= dropTargetIndex && index < dropTargetIndex + draggingSlotCount;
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
          const canFit = slotCanFitBooking[index];
          const inDropTarget = isSlotInDropTarget(index);
          const inSelection = isSlotInSelection(index);
          const isSelectionStart = selectionInfo && index === selectionInfo.startIdx;
          const tooSmall = !booked && !canFit;

          return (
            <div
              key={slot.time}
              className={cn(
                "h-12 border-b border-border-light transition-colors",
                !booked && canFit && !isSelecting && "hover:bg-primary/5 cursor-pointer",
                tooSmall && !isSelecting && "hover:bg-gray-100 cursor-not-allowed",
                !booked && isSelecting && "cursor-ns-resize",
                inDropTarget && "bg-primary/20 ring-2 ring-primary ring-inset",
                inSelection && selectionInfo?.isValid && "bg-primary/20",
                inSelection && !selectionInfo?.isValid && "bg-error/20"
              )}
              onMouseDown={() => !tooSmall && handleMouseDown(index, slot.minutes)}
              onMouseEnter={() => handleMouseEnter(index)}
              onDragOver={(e) => handleDragOver(e, index, slot.minutes)}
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
              {!booked && canFit && !isSelecting && !inSelection && (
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
              style={getSlotPosition(booking.start_at, durationMinutes, ROW_HEIGHT, startHour, timezone)}
              onClick={() => onBookingClick(booking)}
              onDragStart={onDragStart}
              isDragging={draggingBookingId === booking.id}
            />
          );
        })}
      </div>
    </div>
  );
}
