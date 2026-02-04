import { useState, useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import PhoneInput from '../ui/PhoneInput';
import type { Court, SlotDuration, CalendarBooking } from '../../types';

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
    customer_name: string;
    customer_phone: string;
    notes?: string;
  }) => Promise<void>;
}

// Generate time slots for the dropdown
function generateTimeOptions(startHour: number, endHour: number): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  for (let hour = startHour; hour < endHour; hour++) {
    for (let min = 0; min < 60; min += 30) {
      const timeValue = `${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`;
      options.push({ value: timeValue, label: timeValue });
    }
  }
  return options;
}

// Check if a time slot conflicts with existing bookings
function isTimeSlotBooked(
  time: string,
  duration: number,
  courtId: string,
  bookings: CalendarBooking[],
  selectedDate: Date
): boolean {
  if (!courtId) return false;

  const dateStr = selectedDate.toISOString().split('T')[0];
  const [hours, minutes] = time.split(':').map(Number);
  const slotStartMinutes = hours * 60 + minutes;
  const slotEndMinutes = slotStartMinutes + duration;

  // Filter bookings for the selected court that are confirmed or pending
  const courtBookings = bookings.filter(
    (b) => b.court_id === courtId && (b.status === 'CONFIRMED' || b.status === 'PENDING_PAYMENT')
  );

  return courtBookings.some((booking) => {
    const bookingStart = new Date(booking.start_at);
    const bookingEnd = new Date(booking.end_at);

    // Check if booking is on the same date
    const bookingDateStr = bookingStart.toISOString().split('T')[0];
    if (bookingDateStr !== dateStr) return false;

    const bookingStartMinutes = bookingStart.getHours() * 60 + bookingStart.getMinutes();
    const bookingEndMinutes = bookingEnd.getHours() * 60 + bookingEnd.getMinutes();

    // Check for overlap: new slot would conflict if it starts before existing ends AND ends after existing starts
    return slotStartMinutes < bookingEndMinutes && slotEndMinutes > bookingStartMinutes;
  });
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
}: BookingSidebarProps) {
  // Generate all possible time slots
  const allTimeOptions = useMemo(() => generateTimeOptions(startHour, endHour), [startHour, endHour]);
  const [courtId, setCourtId] = useState(selectedCourtId || '');
  const defaultTime = `${startHour.toString().padStart(2, '0')}:00`;
  const [time, setTime] = useState(selectedTime || defaultTime);
  const [duration, setDuration] = useState<number>(selectedDuration || slotDurations[0] || 90);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Filter out booked time slots based on selected court and duration
  const availableTimeOptions = useMemo(() => {
    return allTimeOptions.filter(
      (option) => !isTimeSlotBooked(option.value, duration, courtId, bookings, selectedDate)
    );
  }, [allTimeOptions, duration, courtId, bookings, selectedDate]);

  // Update court when prop changes
  if (selectedCourtId && courtId !== selectedCourtId) {
    setCourtId(selectedCourtId);
  }

  // Update time when prop changes
  useEffect(() => {
    if (selectedTime && selectedTime !== time) {
      setTime(selectedTime);
    }
  }, [selectedTime]);

  // Update duration when prop changes
  useEffect(() => {
    if (selectedDuration && selectedDuration !== duration) {
      setDuration(selectedDuration);
    }
  }, [selectedDuration]);

  // Auto-select first available time if current selection is no longer available
  useEffect(() => {
    if (availableTimeOptions.length > 0) {
      const isCurrentTimeAvailable = availableTimeOptions.some((opt) => opt.value === time);
      if (!isCurrentTimeAvailable) {
        setTime(availableTimeOptions[0].value);
      }
    }
  }, [availableTimeOptions, time]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!courtId || !time || !customerName.trim() || !customerPhone.trim()) {
      setError('Please fill in all required fields');
      return;
    }

    setLoading(true);

    try {
      const dateStr = selectedDate.toISOString().split('T')[0];
      const startAt = `${dateStr}T${time}:00`;

      await onSubmit({
        court_id: courtId,
        start_at: startAt,
        duration_minutes: duration,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        notes: notes.trim() || undefined,
      });

      // Reset form
      setCustomerName('');
      setCustomerPhone('');
      setNotes('');
      onClose();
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
      <div className="fixed right-0 top-0 h-full w-96 bg-white shadow-xl z-50 flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-lg font-semibold text-text">New Booking</h2>
          <button
            onClick={onClose}
            className="p-1 text-text-secondary hover:text-text rounded-md hover:bg-background-secondary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col">
          <div className="flex-1 p-6 space-y-4 overflow-y-auto">
            <Select
              label="Court"
              value={courtId}
              onChange={(e) => setCourtId(e.target.value)}
              disabled={!!selectedCourtId}
              options={[
                { value: '', label: 'Select a court' },
                ...courts.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />

            <Select
              label="Time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              options={availableTimeOptions.length > 0 ? availableTimeOptions : [{ value: '', label: 'No slots available' }]}
              disabled={availableTimeOptions.length === 0}
            />

            <Select
              label="Duration"
              value={duration.toString()}
              onChange={(e) => setDuration(Number(e.target.value))}
              options={slotDurations.map((d) => ({
                value: d.toString(),
                label: `${d} minutes${d === 60 ? ' (1 hour)' : d === 90 ? ' (1.5 hours)' : ' (2 hours)'}`,
              }))}
            />

            <Input
              label="Customer Name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Enter customer name"
              required
            />

            <PhoneInput
              label="Phone"
              value={customerPhone}
              onChange={setCustomerPhone}
              placeholder="Phone number"
              required
              defaultCountryCode="GR"
            />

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

            {error && (
              <p className="text-sm text-error">{error}</p>
            )}
          </div>

          <div className="p-6 border-t border-border flex gap-3">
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
              Create Booking
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
