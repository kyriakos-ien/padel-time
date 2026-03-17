import { Check, CheckCircle, Circle, CircleDot, GripVertical, Repeat, Users } from 'lucide-react';
import { cn } from '../../utils/cn';
import type { CalendarBooking } from '../../types';

interface BookingSlotProps {
  booking: CalendarBooking;
  style: { top: number; height: number };
  onClick: () => void;
  onDragStart: (booking: CalendarBooking) => void;
  isDragging?: boolean;
}

export default function BookingSlot({ booking, style, onClick, onDragStart, isDragging }: BookingSlotProps) {
  const isRecurring = !!booking.series_id;

  const getBookingColors = () => {
    if (isRecurring) {
      return 'bg-[#EDE9FE] border-[#7C3AED]';
    }
    switch (booking.booking_source) {
      case 'MANUAL':
        return 'bg-booking-manual border-booking-manual-border';
      case 'ONLINE':
        return 'bg-booking-online border-booking-online-border';
      case 'PENDING':
        return 'bg-booking-pending border-booking-pending-border';
      default:
        return 'bg-background-tertiary border-border';
    }
  };

  const getPaymentIcon = () => {
    if (booking.booking_source !== 'ONLINE') return null;

    switch (booking.payment_status) {
      case 'PAID':
        return <Check className="w-3.5 h-3.5 text-secondary" />;
      case 'UNPAID':
        return <Circle className="w-3.5 h-3.5 text-text-tertiary" />;
      case 'PARTIAL':
        return <CircleDot className="w-3.5 h-3.5 text-warning" />;
      default:
        return null;
    }
  };

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('bookingId', booking.id);
    e.dataTransfer.effectAllowed = 'move';
    // Delay so the browser captures the drag image before we hide the element
    requestAnimationFrame(() => {
      onDragStart(booking);
    });
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className={cn(
        'absolute left-1 right-1 rounded-md border-l-4 px-2 py-1 cursor-grab',
        'hover:shadow-md transition-shadow overflow-hidden',
        'active:cursor-grabbing active:opacity-70',
        isDragging && 'opacity-30 pointer-events-none',
        getBookingColors()
      )}
      style={{
        top: `${style.top}px`,
        height: `${style.height - 4}px`,
      }}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-1">
        <div className="flex items-center gap-1 min-w-0">
          <GripVertical className="w-3 h-3 text-text-tertiary flex-shrink-0" />
          <span className="text-sm font-medium text-text truncate">
            {booking.customer_name}
          </span>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {booking.booking_source === 'MANUAL' && booking.filled_count !== undefined && (
            <span className={cn(
              'inline-flex items-center gap-0.5 text-md font-semibold',
              booking.filled_count >= 4 ? 'text-secondary' : 'text-orange-500'
            )}>
              <Users className="w-3.5 h-3.5" />
              {booking.filled_count}/4
            </span>
          )}
          {isRecurring && (
            <Repeat className="w-3 h-3 text-[#7C3AED]" />
          )}
          {booking.checked_in_at && (
            <CheckCircle className="w-3.5 h-3.5 text-secondary" />
          )}
          {getPaymentIcon()}
        </div>
      </div>
      {style.height > 50 && booking.booking_source === 'MANUAL' && booking.roster_names && booking.roster_names.length > 1 && (
        <p className="text-xs text-text-secondary truncate mt-0.5 ml-4">
          {booking.roster_names.slice(1).join(', ')}
        </p>
      )}
      {style.height > 60 && booking.notes && (
        <p className="text-xs text-text-secondary truncate mt-0.5 ml-4">
          {booking.notes}
        </p>
      )}
    </div>
  );
}
