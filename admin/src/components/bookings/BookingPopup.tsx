import { X, Phone, Clock, MapPin, FileText } from 'lucide-react';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { formatTime } from '../../utils/date';
import type { CalendarBooking } from '../../types';

interface BookingPopupProps {
  booking: CalendarBooking | null;
  onClose: () => void;
  onCancel: (bookingId: string) => Promise<void>;
  courtName: string;
}

export default function BookingPopup({ booking, onClose, onCancel, courtName }: BookingPopupProps) {
  if (!booking) return null;

  const getSourceBadge = () => {
    switch (booking.booking_source) {
      case 'MANUAL':
        return <Badge variant="success">Walk-in</Badge>;
      case 'ONLINE':
        return <Badge variant="primary">Online</Badge>;
      case 'PENDING':
        return <Badge variant="warning">Open Game</Badge>;
      default:
        return null;
    }
  };

  const getPaymentBadge = () => {
    if (booking.booking_source !== 'ONLINE') return null;

    switch (booking.payment_status) {
      case 'PAID':
        return <Badge variant="success">Paid</Badge>;
      case 'UNPAID':
        return <Badge variant="error">Unpaid</Badge>;
      case 'PARTIAL':
        return <Badge variant="warning">Partial</Badge>;
      default:
        return null;
    }
  };

  const handleCancel = async () => {
    if (window.confirm('Are you sure you want to cancel this booking?')) {
      await onCancel(booking.id);
      onClose();
    }
  };

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />

      {/* Popup */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white rounded-lg shadow-xl z-50">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-text">Booking Details</h2>
            {getSourceBadge()}
            {getPaymentBadge()}
          </div>
          <button
            onClick={onClose}
            className="p-1 text-text-secondary hover:text-text rounded-md hover:bg-background-secondary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <h3 className="text-xl font-semibold text-text">{booking.customer_name}</h3>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3 text-text-secondary">
              <MapPin className="w-4 h-4" />
              <span>{courtName}</span>
            </div>

            <div className="flex items-center gap-3 text-text-secondary">
              <Clock className="w-4 h-4" />
              <span>
                {formatTime(booking.start_at)} - {formatTime(booking.end_at)}
              </span>
            </div>

            {booking.customer_phone && (
              <div className="flex items-center gap-3 text-text-secondary">
                <Phone className="w-4 h-4" />
                <span>{booking.customer_phone}</span>
              </div>
            )}

            {booking.notes && (
              <div className="flex items-start gap-3 text-text-secondary">
                <FileText className="w-4 h-4 mt-0.5" />
                <span>{booking.notes}</span>
              </div>
            )}
          </div>

          {booking.booking_source === 'ONLINE' && (
            <div className="pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">Total</span>
                <span className="text-lg font-semibold text-text">
                  €{(booking.price_total / 100).toFixed(2)}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-border flex gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={onClose}
          >
            Close
          </Button>
          {booking.status !== 'CANCELLED' && (
            <Button
              variant="danger"
              className="flex-1"
              onClick={handleCancel}
            >
              Cancel Booking
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
