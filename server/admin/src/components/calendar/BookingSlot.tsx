import { Check, CheckCircle, Circle, CircleDot, GripVertical } from 'lucide-react';
import { cn } from '../../utils/cn';
import type { CalendarBooking } from '../../types';

interface BookingSlotProps {
  booking: CalendarBooking;
  style: { top: number; height: number };
  onClick: () => void;
  onDragStart: (booking: CalendarBooking) => void;
}

export default function BookingSlot({ booking, style, onClick, onDragStart }: BookingSlotProps) {
  const getBookingColors = () => {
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
    onDragStart(booking);
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className={cn(
        'absolute left-1 right-1 rounded-md border-l-4 px-2 py-1 cursor-grab',
        'hover:shadow-md transition-shadow overflow-hidden',
        'active:cursor-grabbing active:opacity-70',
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
          {booking.checked_in_at && (
            <CheckCircle className="w-3.5 h-3.5 text-secondary" />
          )}
          {getPaymentIcon()}
        </div>
      </div>
      {style.height > 60 && booking.notes && (
        <p className="text-xs text-text-secondary truncate mt-0.5 ml-4">
          {booking.notes}
        </p>
      )}
    </div>
  );
}
