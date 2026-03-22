import { useState, useEffect, useRef, useMemo } from 'react';
import { Phone, Clock, MapPin, FileText, Users, UserPlus, CheckCircle, Repeat, X as XIcon } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import PlayerPickerModal from '../players/PlayerPickerModal';
import PlayerSearchInput from '../players/PlayerSearchInput';
import PlayerHistoryModal from '../players/PlayerHistoryModal';
import { formatTimeInTimezone } from '../../utils/date';
import { getEventDetails } from '../../api/players';
import { useCheckInBooking, useAddPlayerToBooking, useRemovePlayerFromBooking, useClaimBookingSeats } from '../../hooks/mutations';
import { useBookingPlayers } from '../../hooks/queries';
import { toast } from '../../store/toast';
import type { CalendarBooking, EventDetails, ClubPlayer } from '../../types';

interface BookingPopupProps {
  booking: CalendarBooking | null;
  onClose: () => void;
  onCancel: (bookingId: string) => Promise<void>;
  onCancelSeries?: (seriesId: string, scope: 'all' | 'future', fromDate?: string) => Promise<void>;
  courtName: string;
  clubId?: string;
  onBookingUpdated?: () => void;
  timezone?: string;
  countryCode?: string;
}

export default function BookingPopup({ booking, onClose, onCancel, onCancelSeries, courtName, clubId, onBookingUpdated, timezone, countryCode }: BookingPopupProps) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [showSeriesActions, setShowSeriesActions] = useState(false);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Event details state
  const [eventDetails, setEventDetails] = useState<EventDetails | null>(null);
  const [loadingEvent, setLoadingEvent] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Local state for optimistic UI updates
  const [isCheckedIn, setIsCheckedIn] = useState(!!booking?.checked_in_at);

  // Check-in mutation
  const checkInMutation = useCheckInBooking();

  // Booking players (roster) for manual bookings
  const isManualBooking = booking?.type === 'MANUAL';
  const { data: rosterPlayers } = useBookingPlayers(
    clubId,
    isManualBooking ? booking?.id : undefined
  );
  const addPlayerMutation = useAddPlayerToBooking(clubId);
  const removePlayerMutation = useRemovePlayerFromBooking(clubId);
  const claimSeatsMutation = useClaimBookingSeats(clubId);
  const [addingSeat, setAddingSeat] = useState<number | null>(null);
  const [removingSeat, setRemovingSeat] = useState<number | null>(null);
  const [claimingSeats, setClaimingSeats] = useState(false);
  const [historyPlayer, setHistoryPlayer] = useState<ClubPlayer | null>(null);
  const rosterGuestIds = useMemo(() =>
    (rosterPlayers || []).filter(p => p.status === 'filled' && p.guest_id).map(p => p.guest_id!),
    [rosterPlayers]
  );

  const handleAddPlayer = async (seatNumber: number, player: { name: string; phone: string }) => {
    if (!booking) return;
    try {
      await addPlayerMutation.mutateAsync({
        bookingId: booking.id,
        data: { name: player.name, phone: player.phone, seat_number: seatNumber },
      });
      setAddingSeat(null);
      toast.success('Player added');
      onBookingUpdated?.();
    } catch {
      toast.error('Failed to add player');
    }
  };

  const handleRemovePlayer = async (seatNumber: number, action: 'empty' | 'reserve') => {
    if (!booking) return;
    setRemovingSeat(null);
    try {
      await removePlayerMutation.mutateAsync({
        bookingId: booking.id,
        seatNumber,
        action,
      });
      toast.success(action === 'empty' ? 'Seat emptied' : 'Seat reserved');
      onBookingUpdated?.();
    } catch {
      toast.error('Failed to update seat');
    }
  };

  const handleClaimSeats = async (player: { name: string; phone: string }, seatCount: number) => {
    if (!booking) return;
    try {
      await claimSeatsMutation.mutateAsync({
        bookingId: booking.id,
        data: { name: player.name, phone: player.phone, seat_count: seatCount },
      });
      setClaimingSeats(false);
      toast.success(`${seatCount} seat${seatCount > 1 ? 's' : ''} reserved`);
      onBookingUpdated?.();
    } catch {
      toast.error('Failed to reserve seats');
    }
  };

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
    setShowSeriesActions(false);
    setEventDetails(null);
    setPickerOpen(false);
    setIsCheckedIn(!!booking?.checked_in_at);
    setAddingSeat(null);
    setRemovingSeat(null);
    setClaimingSeats(false);
    return () => {
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    };
  }, [booking]);

  // Load event details for open games
  useEffect(() => {
    let cancelled = false;

    if (booking?.type === 'PUBLIC_EVENT' && booking.event_id && clubId) {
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
    const badges = [];
    // Status badge — pending if awaiting payment or roster incomplete
    const isPending = booking.status === 'PENDING_PAYMENT'
      || (booking.filled_count !== undefined && booking.filled_count < 4);
    if (isPending) {
      badges.push(<Badge key="status" variant="warning">Pending</Badge>);
    } else {
      badges.push(<Badge key="status" variant="success">Confirmed</Badge>);
    }
    // Type badges
    if (booking.series_id) {
      badges.push(<Badge key="recurring" variant="default"><Repeat className="w-3 h-3 mr-1 inline" />Recurring</Badge>);
    }
    if (booking.type === 'PUBLIC_EVENT') {
      badges.push(<Badge key="type" variant="primary">Open Match</Badge>);
    }
    // Source badge
    badges.push(
      <Badge key="source" variant="default">
        {booking.booking_source === 'ONLINE' ? 'Online' : 'Manual'}
      </Badge>
    );
    return <>{badges}</>;
  };

  const handleCancelSeriesAction = async (scope: 'all' | 'future') => {
    if (!booking?.series_id || !onCancelSeries) return;
    setCancelling(true);
    try {
      await onCancelSeries(booking.series_id, scope, booking.start_at);
      onClose();
    } finally {
      setCancelling(false);
      setShowSeriesActions(false);
    }
  };

  const getPaymentBadge = () => {
    if (!booking || booking.booking_source !== 'ONLINE' || !booking.payment_status) return null;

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

    // For recurring bookings, show the choice instead of direct cancel
    if (booking.series_id && onCancelSeries && !showSeriesActions) {
      setShowSeriesActions(true);
      return;
    }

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
    showSeriesActions ? (
      <div className="flex flex-col gap-2 w-full">
        <p className="text-sm font-medium text-text">Cancel which events?</p>
        <Button
          variant="danger"
          className="w-full"
          onClick={() => {
            // Cancel just this one event (regular cancel)
            setCancelling(true);
            setShowSeriesActions(false);
            onCancel(booking.id).then(onClose).finally(() => setCancelling(false));
          }}
          loading={cancelling}
        >
          This Event Only
        </Button>
        <Button
          variant="danger"
          className="w-full"
          onClick={() => handleCancelSeriesAction('future')}
          loading={cancelling}
        >
          This & All Future Events
        </Button>
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setShowSeriesActions(false)}
        >
          Back
        </Button>
      </div>
    ) : (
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
    )
  ) : null;

  return (
    <>
      <Modal
        isOpen={!!booking}
        onClose={onClose}
        title="Booking Details"
        titleExtra={<>{getSourceBadge()}{getPaymentBadge()}</>}
        footer={footer}
        size="md"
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
                  {formatTimeInTimezone(booking.start_at, timezone)} - {formatTimeInTimezone(booking.end_at, timezone)}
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

              {/* Player count — hidden when roster section is shown */}
              {!isManualBooking && (
                <div className="flex items-center gap-3 text-text-secondary">
                  <Users className="w-4 h-4" />
                  <span>{booking.players_count} player{booking.players_count !== 1 ? 's' : ''}</span>
                </div>
              )}
            </div>

            {/* Roster Section for Manual Bookings */}
            {isManualBooking && booking.status !== 'CANCELLED' && (
              <div className="pt-3 border-t border-border">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-text-secondary" />
                    <span className="font-medium text-text">
                      Roster ({rosterPlayers ? rosterPlayers.length : 0}/4)
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {[1, 2, 3, 4].map(seatNum => {
                    const player = rosterPlayers?.find(p => p.seat_number === seatNum);

                    // Filled seat — known player
                    if (player?.status === 'filled') {
                      return (
                        <div key={seatNum} className="flex items-center gap-3 p-2 bg-background-secondary rounded-lg">
                          <div className="w-7 h-7 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                            <span className="text-primary text-xs font-semibold">
                              {player.guest_name?.[0]?.toUpperCase() || '?'}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <button
                              type="button"
                              onClick={() => player.guest_id && setHistoryPlayer({
                                id: player.guest_id,
                                name: player.guest_name || '',
                                phone: player.guest_phone || '',
                              } as ClubPlayer)}
                              className="text-sm text-text block truncate hover:text-primary hover:underline transition-colors text-left"
                            >
                              {player.guest_name}
                            </button>
                            {player.guest_phone && (
                              <span className="text-xs text-text-secondary">{player.guest_phone}</span>
                            )}
                          </div>
                          {(player.seat_number > 1 || (rosterPlayers?.filter(p => p.status === 'filled').length ?? 0) > 1) && removingSeat !== seatNum && (
                            <button
                              type="button"
                              onClick={() => setRemovingSeat(seatNum)}
                              className="text-text-tertiary hover:text-error transition-colors flex-shrink-0"
                            >
                              <XIcon className="w-4 h-4" />
                            </button>
                          )}
                          {removingSeat === seatNum && (
                            <div className="flex gap-1 flex-shrink-0">
                              {player.reserved_by && (
                                <button
                                  type="button"
                                  onClick={() => handleRemovePlayer(seatNum, 'reserve')}
                                  className="text-xs px-2 py-1 bg-warning/10 text-warning rounded hover:bg-warning/20"
                                >
                                  Keep Reserved
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemovePlayer(seatNum, 'empty')}
                                className="text-xs px-2 py-1 bg-error/10 text-error rounded hover:bg-error/20"
                              >
                                Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setRemovingSeat(null)}
                                className="text-xs px-2 py-1 text-text-tertiary"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    }

                    // Reserved seat — claimed but player unknown
                    if (player?.status === 'reserved') {
                      return (
                        <div key={seatNum} className="flex items-center gap-3 p-2 bg-background-secondary/50 rounded-lg border border-dashed border-border">
                          {addingSeat === seatNum && clubId ? (
                            <div className="flex-1">
                              <PlayerSearchInput
                                clubId={clubId}
                                onSelect={(p) => handleAddPlayer(seatNum, p)}
                                placeholder="Search player..."
                                excludeIds={rosterGuestIds}
                                defaultCountryCode={countryCode}
                              />
                              <button
                                type="button"
                                onClick={() => setAddingSeat(null)}
                                className="text-xs text-text-tertiary mt-1 hover:underline"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="w-7 h-7 bg-warning/10 rounded-full flex items-center justify-center flex-shrink-0">
                                <span className="text-warning text-xs font-semibold">?</span>
                              </div>
                              <div className="flex-1">
                                <span className="text-sm text-text-tertiary italic">
                                  Reserved{player.reserved_by_name ? ` by ${player.reserved_by_name}` : ''}
                                </span>
                              </div>
                              <div className="flex gap-1 flex-shrink-0">
                                {clubId && (
                                  <button
                                    type="button"
                                    onClick={() => setAddingSeat(seatNum)}
                                    className="text-primary hover:text-primary/80 transition-colors"
                                    title="Add player"
                                  >
                                    <UserPlus className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemovePlayer(seatNum, 'empty')}
                                  className="text-text-tertiary hover:text-error transition-colors"
                                  title="Remove reservation"
                                >
                                  <XIcon className="w-4 h-4" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    }

                    // Empty seat — skip rendering, handled by "Add more players" button
                    return null;
                  })}
                </div>

                {/* Reserve Seats — lets someone claim multiple empty seats at once */}
                {(() => {
                  const occupiedCount = (rosterPlayers || []).length;
                  const availableCount = 4 - occupiedCount;
                  if (availableCount === 0 || !clubId) return null;

                  if (!claimingSeats) {
                    return (
                      <button
                        type="button"
                        onClick={() => setClaimingSeats(true)}
                        className="mt-3 flex items-center gap-2 text-sm text-primary hover:text-primary/80 transition-colors"
                      >
                        <UserPlus className="w-4 h-4" />
                        Add more players ({availableCount} seat{availableCount > 1 ? 's' : ''} available)
                      </button>
                    );
                  }

                  return (
                    <ClaimSeatsForm
                      clubId={clubId}
                      availableCount={availableCount}
                      excludeIds={rosterGuestIds}
                      onClaim={handleClaimSeats}
                      onCancel={() => setClaimingSeats(false)}
                      loading={claimSeatsMutation.isPending}
                      countryCode={countryCode}
                    />
                  );
                })()}
              </div>
            )}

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
            {booking.type === 'PUBLIC_EVENT' && (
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

      {/* Player History Modal */}
      {historyPlayer && clubId && (
        <PlayerHistoryModal
          isOpen={!!historyPlayer}
          onClose={() => setHistoryPlayer(null)}
          player={historyPlayer}
          clubId={clubId}
        />
      )}
    </>
  );
}

function ClaimSeatsForm({
  clubId,
  availableCount,
  excludeIds,
  onClaim,
  onCancel,
  loading,
  countryCode,
}: {
  clubId: string;
  availableCount: number;
  excludeIds: string[];
  onClaim: (player: { name: string; phone: string }, count: number) => void;
  onCancel: () => void;
  loading: boolean;
  countryCode?: string;
}) {
  const [selectedPlayer, setSelectedPlayer] = useState<{ name: string; phone: string } | null>(null);
  const [seatCount, setSeatCount] = useState(availableCount);

  return (
    <div className="mt-3 p-3 bg-background-secondary rounded-lg border border-border space-y-3">
      <label className="block text-sm font-medium text-text">Reserve seats for:</label>
      {selectedPlayer ? (
        <div className="flex items-center gap-2 p-2 bg-white rounded-md border border-border">
          <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-primary text-[10px] font-semibold">{selectedPlayer.name[0]?.toUpperCase()}</span>
          </div>
          <span className="text-sm text-text flex-1 truncate">{selectedPlayer.name}</span>
          <button type="button" onClick={() => setSelectedPlayer(null)} className="text-text-tertiary hover:text-error">
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <PlayerSearchInput
          clubId={clubId}
          onSelect={(p) => setSelectedPlayer({ name: p.name, phone: p.phone })}
          placeholder="Search player..."
          excludeIds={excludeIds}
          defaultCountryCode={countryCode}
        />
      )}
      {selectedPlayer && (
        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">How many seats?</label>
          <div className="flex gap-2">
            {Array.from({ length: availableCount }, (_, i) => i + 1).map(n => (
              <button
                key={n}
                type="button"
                onClick={() => setSeatCount(n)}
                className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  seatCount === n
                    ? 'bg-primary text-white'
                    : 'bg-white text-text-secondary border border-border hover:border-primary'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 px-3 py-1.5 text-xs text-text-secondary border border-border rounded-md hover:bg-white"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => selectedPlayer && onClaim(selectedPlayer, seatCount)}
          disabled={!selectedPlayer || loading}
          className="flex-1 px-3 py-1.5 text-xs text-white bg-primary rounded-md hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? 'Reserving...' : `Reserve ${seatCount} seat${seatCount > 1 ? 's' : ''}`}
        </button>
      </div>
    </div>
  );
}
