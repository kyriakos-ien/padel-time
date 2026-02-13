import { useState, useEffect, useRef } from 'react';
import { Phone, Clock, MapPin, FileText, Users, UserPlus, CheckCircle } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import PlayerPickerModal from '../players/PlayerPickerModal';
import { formatTime } from '../../utils/date';
import { getEventDetails } from '../../api/players';
import { useCheckInBooking } from '../../hooks/mutations';
import { toast } from '../../store/toast';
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

  // Local state for optimistic UI updates
  const [isCheckedIn, setIsCheckedIn] = useState(!!booking?.checked_in_at);

  // Check-in mutation
  const checkInMutation = useCheckInBooking();

  const handleCheckIn = async () => {
    if (!booking) return;
    try {
      const result = await checkInMutation.mutateAsync(booking.id);
      setIsCheckedIn(result.checked_in);
      toast.success(result.checked_in ? 'Checked in!' : 'Check-in removed');
      onBookingUpdated?.();
    } catch {
      toast.error('Failed to update check-in');
    }
  };

  // Reset state when booking changes
  useEffect(() => {
    setConfirmingCancel(false);
    setCancelling(false);
    setEventDetails(null);
    setPickerOpen(false);
    setIsCheckedIn(!!booking?.checked_in_at);
    return () => {
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    };
  }, [booking]);

  // Load event details for open games
  useEffect(() => {
    let cancelled = false;

    if (booking?.booking_source === 'PENDING' && booking.event_id && clubId) {
      setLoadingEvent(true);
      getEventDetails(clubId, booking.event_id)
        .then((details) => {
          if (!cancelled) setEventDetails(details);
        })
        .catch(() => {
          // Non-critical, just don't show event info
        })
        .finally(() => {
          if (!cancelled) setLoadingEvent(false);
        });
    }

    return () => { cancelled = true; };
  }, [booking, clubId]);

  const getSourceBadge = () => {
    if (!booking) return null;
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
    if (!booking || booking.booking_source !== 'ONLINE') return null;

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
    if (!booking) return;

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
    if (booking?.event_id && clubId) {
      getEventDetails(clubId, booking.event_id)
        .then(setEventDetails)
        .catch(() => {});
    }
    onBookingUpdated?.();
  };

  const footer = booking ? (
    <>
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
    </>
  ) : null;

  return (
    <>
      <Modal
        isOpen={!!booking}
        onClose={onClose}
        title="Booking Details"
        titleExtra={<>{getSourceBadge()}{getPaymentBadge()}</>}
        footer={footer}
        size="sm"
      >
        {booking && (
          <div className="space-y-4">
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

              {/* Player count */}
              <div className="flex items-center gap-3 text-text-secondary">
                <Users className="w-4 h-4" />
                <span>{booking.players_count} player{booking.players_count !== 1 ? 's' : ''}</span>
              </div>
            </div>

            {/* Check-in Action */}
            {booking.status !== 'CANCELLED' && (
              <div className="pt-3 border-t border-border">
                <Button
                  size="sm"
                  variant={isCheckedIn ? 'primary' : 'outline'}
                  onClick={handleCheckIn}
                  loading={checkInMutation.isPending}
                  className="w-full"
                >
                  <CheckCircle className="w-4 h-4 mr-1" />
                  {isCheckedIn ? 'Checked In' : 'Check In'}
                </Button>
              </div>
            )}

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

            <div className="pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">Price</span>
                <span className="text-lg font-semibold text-text">
                  {booking.price_total > 0 ? (
                    <>
                      {booking.currency === 'EUR' ? '\u20AC' : booking.currency}{' '}
                      {(booking.price_total / 100).toFixed(2)}
                    </>
                  ) : (
                    <span className="text-text-tertiary">Not set</span>
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Player Picker Modal */}
      {eventDetails && clubId && booking?.event_id && (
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
