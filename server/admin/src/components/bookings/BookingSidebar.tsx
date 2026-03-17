import { useState, useEffect, useMemo } from 'react';
import { X, Repeat, Users, UserPlus, Trash2, Clock } from 'lucide-react';
import CustomSelect from '../ui/CustomSelect';
import Button from '../ui/Button';
import Input from '../ui/Input';
import PlayerSearchInput from '../players/PlayerSearchInput';
import { generateTimeOptions, isTimeSlotBooked } from '../../utils/booking';
import { buildLocalISO, formatDate } from '../../utils/date';
import type { Court, SlotDuration, CalendarBooking, RecurrencePattern } from '../../types';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface RosterPlayer {
  id: string;
  name: string;
  phone: string;
}

interface BookingSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  courts: Court[];
  bookings: CalendarBooking[];
  selectedCourtId: string | null;
  selectedTime: string | null;
  selectedDate: Date;
  selectedDuration?: number;
  slotDurations?: SlotDuration[];
  startHour?: number;
  endHour?: number;
  onSubmit: (data: {
    court_id: string;
    start_at: string;
    duration_minutes: number;
    guest_id?: string;
    customer_name?: string;
    customer_phone?: string;
    notes?: string;
    players_count?: number;
    additional_players?: Array<{ name: string; phone: string }>;
  }) => Promise<void>;
  onSubmitRecurring?: (data: {
    court_id: string;
    label: string;
    time: string;
    duration_minutes: number;
    start_date: string;
    recurrence: RecurrencePattern;
    guest_id?: string;
    customer_name?: string;
    customer_phone?: string;
    notes?: string;
    players_count?: number;
  }) => Promise<void>;
  timezone?: string;
  clubId?: string;
  countryCode?: string;
}

export default function BookingSidebar({
  isOpen,
  onClose,
  courts,
  bookings,
  selectedCourtId,
  selectedTime,
  selectedDate,
  selectedDuration,
  slotDurations = [90],
  startHour = 9,
  endHour = 23,
  onSubmit,
  onSubmitRecurring,
  timezone,
  clubId,
  countryCode,
}: BookingSidebarProps) {
  // Generate all possible time slots
  const allTimeOptions = useMemo(() => generateTimeOptions(startHour, endHour), [startHour, endHour]);
  const [courtId, setCourtId] = useState(selectedCourtId || '');
  const defaultTime = `${startHour.toString().padStart(2, '0')}:00`;
  const [time, setTime] = useState(selectedTime || defaultTime);
  const [duration, setDuration] = useState<number>(selectedDuration || slotDurations[0] || 90);
  const [playersCount, setPlayersCount] = useState(4);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Booker state
  const [booker, setBooker] = useState<RosterPlayer | null>(null);

  // Additional players (seats 2+)
  const [additionalPlayers, setAdditionalPlayers] = useState<RosterPlayer[]>([]);
  const [showAddPlayer, setShowAddPlayer] = useState(false);

  // Recurring booking state
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringLabel, setRecurringLabel] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'biweekly'>('weekly');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([selectedDate.getDay()]);
  const [endType, setEndType] = useState<'date' | 'count' | 'never'>('count');
  const [endDate, setEndDate] = useState('');
  const [occurrenceCount, setOccurrenceCount] = useState(10);

  // Mark booked/unavailable time slots as disabled
  const timeOptionsWithAvailability = useMemo(() => {
    return allTimeOptions.map((option) => {
      // Check if a booking directly occupies this 30-min slot
      const directlyBooked = isTimeSlotBooked(option.value, 30, courtId, bookings, selectedDate, timezone);
      // Check if the full duration fits (may overlap with a later booking or exceed operating hours)
      const cantFit = !directlyBooked && isTimeSlotBooked(option.value, duration, courtId, bookings, selectedDate, timezone);

      let label = option.label;
      if (directlyBooked) label = `${option.label} (booked)`;
      else if (cantFit) label = `${option.label} (no space)`;

      return { ...option, label, disabled: directlyBooked || cantFit };
    });
  }, [allTimeOptions, duration, courtId, bookings, selectedDate, timezone]);

  const emptySeats = playersCount - 1 - additionalPlayers.length;

  // Reset form state when sidebar opens
  useEffect(() => {
    if (isOpen) {
      setCourtId(selectedCourtId || '');
      setTime(selectedTime || defaultTime);
      setDuration(selectedDuration || slotDurations[0] || 90);
      setPlayersCount(4);
      setNotes('');
      setError('');
      setBooker(null);
      setAdditionalPlayers([]);
      setShowAddPlayer(false);
      setIsRecurring(false);
      setRecurringLabel('');
      setFrequency('weekly');
      setDaysOfWeek([selectedDate.getDay()]);
      setEndType('count');
      setEndDate('');
      setOccurrenceCount(10);
    }
  }, [isOpen]);

  // Auto-select first available time if current selection is no longer available
  useEffect(() => {
    const availableOptions = timeOptionsWithAvailability.filter(opt => !opt.disabled);
    if (availableOptions.length > 0) {
      const isCurrentTimeAvailable = availableOptions.some((opt) => opt.value === time);
      if (!isCurrentTimeAvailable) {
        setTime(availableOptions[0].value);
      }
    }
  }, [timeOptionsWithAvailability, time]);

  // Set default end date (3 months from selected date)
  useEffect(() => {
    if (isRecurring && !endDate) {
      const d = new Date(selectedDate);
      d.setMonth(d.getMonth() + 3);
      setEndDate(formatDate(d));
    }
  }, [isRecurring, selectedDate, endDate]);

  // Update days_of_week when date changes
  useEffect(() => {
    if (isOpen) {
      setDaysOfWeek([selectedDate.getDay()]);
    }
  }, [selectedDate, isOpen]);

  // Trim additional players if seats count drops
  useEffect(() => {
    const maxAdditional = playersCount - 1;
    if (additionalPlayers.length > maxAdditional) {
      setAdditionalPlayers(prev => prev.slice(0, maxAdditional));
    }
  }, [playersCount, additionalPlayers.length]);

  const toggleDayOfWeek = (day: number) => {
    setDaysOfWeek(prev =>
      prev.includes(day)
        ? prev.length > 1 ? prev.filter(d => d !== day) : prev
        : [...prev, day]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!courtId || !time || !booker) {
      setError('Please select a court, time, and booker');
      return;
    }

    if (isRecurring) {
      if (!recurringLabel.trim()) {
        setError('Please enter a name for the recurring booking');
        return;
      }
      if (endType === 'date' && !endDate) {
        setError('Please select an end date');
        return;
      }
      if (endType === 'count' && (!occurrenceCount || occurrenceCount < 1)) {
        setError('Please enter the number of occurrences');
        return;
      }
    }

    setLoading(true);

    try {
      if (isRecurring && onSubmitRecurring) {
        const recurrence: RecurrencePattern = {
          frequency,
          end_type: endType,
        };
        if (frequency !== 'daily') {
          recurrence.days_of_week = daysOfWeek;
        }
        if (endType === 'date') {
          recurrence.end_date = endDate;
        }
        if (endType === 'count') {
          recurrence.count = occurrenceCount;
        }

        await onSubmitRecurring({
          court_id: courtId,
          label: recurringLabel.trim(),
          time,
          duration_minutes: duration,
          start_date: formatDate(selectedDate),
          recurrence,
          guest_id: booker.id || undefined,
          customer_name: booker.id ? undefined : booker.name,
          customer_phone: booker.id ? undefined : booker.phone,
          notes: notes.trim() || undefined,
          players_count: playersCount,
        });
      } else {
        const startAt = buildLocalISO(selectedDate, time, timezone);
        await onSubmit({
          court_id: courtId,
          start_at: startAt,
          duration_minutes: duration,
          guest_id: booker.id || undefined,
          customer_name: booker.id ? undefined : booker.name,
          customer_phone: booker.id ? undefined : booker.phone,
          notes: notes.trim() || undefined,
          players_count: playersCount,
          additional_players: additionalPlayers.length > 0
            ? additionalPlayers.map(p => ({ name: p.name, phone: p.phone }))
            : undefined,
        });

        // Reset form
        setBooker(null);
        setAdditionalPlayers([]);
        setPlayersCount(4);
        setNotes('');
        onClose();
      }
    } catch (err) {
      setError('Failed to create booking. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/20 z-40" onClick={onClose} />

      {/* Sidebar */}
      <div className="fixed right-0 inset-y-0 w-full sm:w-96 bg-white shadow-xl z-50 flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-lg font-semibold text-text">New Booking</h2>
          <button
            onClick={onClose}
            className="p-1 text-text-secondary hover:text-text rounded-md hover:bg-background-secondary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 p-6 space-y-4 overflow-y-auto">
            <CustomSelect
              label="Court"
              value={courtId}
              onChange={setCourtId}
              disabled={!!selectedCourtId}
              options={[
                { value: '', label: 'Select a court' },
                ...courts.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />

            <CustomSelect
              label="Time"
              value={time}
              onChange={setTime}
              options={timeOptionsWithAvailability}
              disabled={!courtId}
              placeholder={!courtId ? 'Select a court first' : 'No slots available'}
              icon={<Clock className="w-4 h-4 text-text-secondary" />}
              badgeForDisabled={(opt) => opt.label.includes('(no space)') ? 'no space' : 'booked'}
            />

            <CustomSelect
              label="Duration"
              value={duration.toString()}
              onChange={(v) => setDuration(Number(v))}
              options={slotDurations.map((d) => ({
                value: d.toString(),
                label: `${d} minutes${d === 60 ? ' (1 hour)' : d === 90 ? ' (1.5 hours)' : ' (2 hours)'}`,
              }))}
            />

            {/* Recurring Toggle */}
            <div className="pt-3 border-t border-border">
              <label className="flex items-center gap-3 cursor-pointer">
                <button
                  type="button"
                  role="switch"
                  aria-checked={isRecurring}
                  onClick={() => setIsRecurring(!isRecurring)}
                  className={`relative inline-flex h-6 w-10 flex-shrink-0 rounded-full transition-colors ${isRecurring ? 'bg-primary' : 'bg-border'}`}
                >
                  <span className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform translate-y-1 ${isRecurring ? 'translate-x-5' : 'translate-x-1'}`} />
                </button>
                <div className="flex items-center gap-2">
                  <Repeat className="w-4 h-4 text-text-secondary" />
                  <span className="text-sm font-medium text-text">Recurring Booking</span>
                </div>
              </label>
            </div>

            {/* Recurring Options */}
            {isRecurring && (
              <div className="space-y-4 p-4 bg-background-secondary rounded-lg border border-border">
                <Input
                  label="Booking Name"
                  value={recurringLabel}
                  onChange={(e) => setRecurringLabel(e.target.value)}
                  placeholder="e.g. Saturday Coaching"
                  required
                />

                <CustomSelect
                  label="Frequency"
                  value={frequency}
                  onChange={(v) => setFrequency(v as 'daily' | 'weekly' | 'biweekly')}
                  options={[
                    { value: 'daily', label: 'Daily' },
                    { value: 'weekly', label: 'Weekly' },
                    { value: 'biweekly', label: 'Every 2 weeks' },
                  ]}
                />

                {/* Days of week selector for weekly/biweekly */}
                {frequency !== 'daily' && (
                  <div>
                    <label className="block text-sm font-medium text-text mb-2">
                      Days of Week
                    </label>
                    <div className="flex gap-1">
                      {DAY_LABELS.map((label, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => toggleDayOfWeek(i)}
                          className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors ${
                            daysOfWeek.includes(i)
                              ? 'bg-primary text-white'
                              : 'bg-white text-text-secondary border border-border hover:border-primary'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <CustomSelect
                  label="Ends"
                  value={endType}
                  onChange={(v) => setEndType(v as 'date' | 'count' | 'never')}
                  options={[
                    { value: 'count', label: 'After N occurrences' },
                    { value: 'date', label: 'On a specific date' },
                    { value: 'never', label: 'Never (max 1 year)' },
                  ]}
                />

                {endType === 'count' && (
                  <Input
                    label="Number of Occurrences"
                    type="number"
                    value={occurrenceCount.toString()}
                    onChange={(e) => setOccurrenceCount(Math.max(1, Math.min(365, parseInt(e.target.value) || 1)))}
                    min={1}
                    max={365}
                  />
                )}

                {endType === 'date' && (
                  <Input
                    label="End Date"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    min={formatDate(selectedDate)}
                  />
                )}
              </div>
            )}

            {/* Booker */}
            <div className="pt-3 border-t border-border">
              <label className="block text-sm font-medium text-text mb-2">
                Booked by <span className="text-error">*</span>
              </label>
              {booker ? (
                <div className="flex items-center gap-3 p-3 bg-background-secondary rounded-lg border border-border">
                  <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-primary text-sm font-semibold">
                      {booker.name[0]?.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-text truncate">{booker.name}</div>
                    <div className="text-xs text-text-secondary">{booker.phone}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBooker(null)}
                    className="text-text-tertiary hover:text-error transition-colors flex-shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : clubId ? (
                <PlayerSearchInput
                  clubId={clubId}
                  onSelect={(player) => setBooker({ id: player.id, name: player.name, phone: player.phone })}
                  placeholder="Search by name or phone..."
                  defaultCountryCode={countryCode}
                />
              ) : (
                <p className="text-sm text-text-tertiary">Club not loaded</p>
              )}
            </div>

            {/* Seats */}
            <CustomSelect
              label="Seats reserved"
              value={playersCount.toString()}
              onChange={(v) => setPlayersCount(Number(v))}
              options={[
                { value: '1', label: '1 seat' },
                { value: '2', label: '2 seats' },
                { value: '3', label: '3 seats' },
                { value: '4', label: '4 seats' },
              ]}
            />

            {/* Additional Players */}
            {playersCount > 1 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-text flex items-center gap-2">
                    <Users className="w-4 h-4 text-text-secondary" />
                    Known Players ({1 + additionalPlayers.length}/{playersCount})
                  </label>
                </div>

                {additionalPlayers.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {additionalPlayers.map((player, idx) => (
                      <div key={idx} className="flex items-center gap-3 p-2 bg-background-secondary rounded-lg border border-border">
                        <div className="w-7 h-7 bg-secondary/10 rounded-full flex items-center justify-center flex-shrink-0">
                          <span className="text-secondary text-xs font-semibold">
                            {player.name[0]?.toUpperCase()}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm text-text truncate">{player.name}</div>
                          <div className="text-xs text-text-secondary">{player.phone}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAdditionalPlayers(prev => prev.filter((_, i) => i !== idx))}
                          className="text-text-tertiary hover:text-error transition-colors flex-shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {emptySeats > 0 && (
                  <>
                    {showAddPlayer && clubId ? (
                      <div className="space-y-2">
                        <PlayerSearchInput
                          clubId={clubId}
                          onSelect={(player) => {
                            setAdditionalPlayers(prev => [...prev, { id: player.id, name: player.name, phone: player.phone }]);
                            setShowAddPlayer(false);
                          }}
                          placeholder="Search by name or phone..."
                          excludeIds={[booker?.id, ...additionalPlayers.map(p => p.id)].filter(Boolean) as string[]}
                          defaultCountryCode={countryCode}
                        />
                        <button
                          type="button"
                          onClick={() => setShowAddPlayer(false)}
                          className="text-xs text-text-tertiary hover:text-text-secondary"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowAddPlayer(true)}
                        className="flex items-center gap-2 text-sm text-primary hover:text-primary/80 transition-colors"
                      >
                        <UserPlus className="w-4 h-4" />
                        Choose player ({emptySeats} left)
                      </button>
                    )}
                  </>
                )}

                {emptySeats > 0 && (
                  <p className="text-xs text-text-tertiary mt-1">
                    Unfilled seats will be reserved by the booker
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-text mb-1">
                Notes (optional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any notes..."
                className="w-full px-4 py-2 bg-background-secondary border border-border rounded-md text-text placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                rows={3}
              />
            </div>

          </div>

          <div className="flex-shrink-0 p-6 border-t border-border space-y-3">
            {error && (
              <p className="text-sm text-error">{error}</p>
            )}
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1"
                loading={loading}
              >
                {isRecurring ? 'Create Series' : 'Create Booking'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </>
  );
}

