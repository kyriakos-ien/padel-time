import { Check, CheckCircle, Circle, CircleDot, ClipboardList, GraduationCap, Globe, GripVertical, Repeat, Users } from 'lucide-react';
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
  const isPending = booking.status === 'PENDING_PAYMENT'
    || (booking.filled_count !== undefined && booking.filled_count < 4);

  const getBookingColors = () => {
    if (isPending) return 'bg-booking-pending border-booking-pending-accent';
    if (isRecurring) return 'bg-booking-recurring border-booking-recurring-accent';
    if ((booking.type as string) === 'COACHING') return 'bg-booking-coaching border-booking-coaching-accent';
    return 'bg-booking-confirmed border-booking-confirmed-accent';
  };

  const getAccentColor = () => {
    if (isPending) return 'text-booking-pending-accent';
    if (isRecurring) return 'text-booking-recurring-accent';
    if ((booking.type as string) === 'COACHING') return 'text-booking-coaching-accent';
    return 'text-booking-confirmed-accent';
  };

  const getPaymentIcon = () => {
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

  const getSlotIcon = () => {
    const accentClass = getAccentColor();
    // Type icons for recurring and coaching
    if (isRecurring) {
      return <Repeat className={cn('w-5 h-5', accentClass)} />;
    }
    if ((booking.type as string) === 'COACHING') {
      return <GraduationCap className={cn('w-5 h-5', accentClass)} />;
    }
    // Source icons for regular matches (including pending)
    if (booking.booking_source === 'ONLINE') {
      return <Globe className={cn('w-5 h-5', accentClass)} />;
    }
    return <ClipboardList className={cn('w-5 h-5', accentClass)} />;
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
          {booking.type === 'MANUAL' && booking.filled_count !== undefined && (
            <span className={cn(
              'inline-flex items-center gap-0.5 text-md font-semibold',
              getAccentColor()
            )}>
              <Users className="w-3.5 h-3.5" />
              {booking.filled_count}/4
            </span>
          )}
          {booking.checked_in_at && (
            <CheckCircle className="w-3.5 h-3.5 text-secondary" />
          )}
          {getPaymentIcon()}
        </div>
      </div>
      {style.height > 50 && booking.type === 'MANUAL' && booking.roster_names && booking.roster_names.length > 0 && (
        <p className="text-xs text-text-secondary truncate mt-0.5 ml-4">
          {(isRecurring ? booking.roster_names : booking.roster_names.slice(1)).join(', ')}
        </p>
      )}
      {style.height > 60 && booking.notes && (
        <p className="text-xs text-text-secondary truncate mt-0.5 ml-4">
          {booking.notes}
        </p>
      )}
      {getSlotIcon() && (
        <div className="absolute bottom-3 right-2">
          {getSlotIcon()}
        </div>
      )}
    </div>
  );
}
