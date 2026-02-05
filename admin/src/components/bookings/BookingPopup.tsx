import { useState, useEffect, useRef } from 'react';
import { X, Phone, Clock, MapPin, FileText, Users, UserPlus } from 'lucide-react';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import PlayerPickerModal from '../players/PlayerPickerModal';
import { formatTime } from '../../utils/date';
import { getEventDetails } from '../../api/players';
import type { CalendarBooking, EventDetails } from '../../types';

interface BookingPopupProps {
  booking: CalendarBooking | null;
  onClose: () => void;
  onCancel: (bookingId: string) => Promise<void>;
  courtName: string;
  clubId?: string;
  onBookingUpdated?: () => void;
}

export default function BookingPopup({ booking, onClose, onCancel, courtName, clubId, onBookingUpdated }: BookingPopupProps) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Event details state
  const [eventDetails, setEventDetails] = useState<EventDetails | null>(null);
  const [loadingEvent, setLoadingEvent] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Reset state when booking changes
  useEffect(() => {
    setConfirmingCancel(false);
    setCancelling(false);
    setEventDetails(null);
    setPickerOpen(false);
    return () => {
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    };
  }, [booking]);

  // Load event details for open games
  useEffect(() => {
    if (booking?.booking_source === 'PENDING' && booking.event_id && clubId) {
      loadEventDetails();
    }
  }, [booking, clubId]);

  const loadEventDetails = async () => {
    if (!booking?.event_id || !clubId) return;
    setLoadingEvent(true);
    try {
      const details = await getEventDetails(clubId, booking.event_id);
      setEventDetails(details);
    } catch {
      // Non-critical, just don't show event info
    } finally {
      setLoadingEvent(false);
    }
  };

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
    if (!confirmingCancel) {
      setConfirmingCancel(true);
      confirmTimerRef.current = setTimeout(() => setConfirmingCancel(false), 3000);
      return;
    }

    if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    setCancelling(true);
    try {
      await onCancel(booking.id);
      onClose();
    } finally {
      setCancelling(false);
      setConfirmingCancel(false);
    }
  };

  const handlePlayerAdded = () => {
    loadEventDetails();
    onBookingUpdated?.();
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
            aria-label="Close"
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

          {/* Event Participants Section */}
          {booking.booking_source === 'PENDING' && (
            <div className="pt-3 border-t border-border">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-text-secondary" />
                  <span className="font-medium text-text">
                    Players ({eventDetails?.slots_filled ?? '?'}/{eventDetails?.slots_total ?? 4})
                  </span>
                </div>
                {eventDetails && eventDetails.status === 'OPEN' && clubId && booking.event_id && (
                  <Button
                    size="sm"
                    onClick={() => setPickerOpen(true)}
                  >
                    <UserPlus className="w-4 h-4 mr-1" />
                    Add Player
                  </Button>
                )}
              </div>

              {loadingEvent ? (
                <p className="text-sm text-text-tertiary">Loading event details...</p>
              ) : eventDetails ? (
                <>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="primary">Level {eventDetails.required_level}</Badge>
                    <Badge variant={eventDetails.gender_rule === 'MIXED' ? 'warning' : 'default'}>
                      {eventDetails.gender_rule}
                    </Badge>
                  </div>

                  {eventDetails.participants.length > 0 ? (
                    <div className="space-y-2">
                      {eventDetails.participants.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center gap-3 p-2 bg-background-secondary rounded-lg"
                        >
                          <div className="w-7 h-7 bg-primary/10 rounded-full flex items-center justify-center">
                            <span className="text-primary text-xs font-semibold">
                              {p.name[0]?.toUpperCase()}
                            </span>
                          </div>
                          <span className="text-sm text-text flex-1">{p.name}</span>
                          {p.level && (
                            <Badge variant="primary">{p.level}</Badge>
                          )}
                          {p.gender && (
                            <span className="text-xs text-text-tertiary">
                              {p.gender === 'MALE' ? 'M' : 'F'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-text-tertiary">No participants yet</p>
                  )}
                </>
              ) : null}
            </div>
          )}

          {booking.booking_source === 'ONLINE' && (
            <div className="pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">Total</span>
                <span className="text-lg font-semibold text-text">
                  {'\u20AC'}{(booking.price_total / 100).toFixed(2)}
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
              loading={cancelling}
            >
              {confirmingCancel ? 'Confirm Cancel?' : 'Cancel Booking'}
            </Button>
          )}
        </div>
      </div>

      {/* Player Picker Modal */}
      {eventDetails && clubId && booking.event_id && (
        <PlayerPickerModal
          isOpen={pickerOpen}
          onClose={() => setPickerOpen(false)}
          clubId={clubId}
          eventId={booking.event_id}
          event={eventDetails}
          onPlayerAdded={handlePlayerAdded}
        />
      )}
    </>
  );
}
