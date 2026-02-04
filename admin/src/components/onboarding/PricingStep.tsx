import { useState, useMemo } from 'react';
import { Plus, Trash2, Info, Clock, AlertTriangle } from 'lucide-react';
import Button from '../ui/Button';
import Card from '../ui/Card';
import { cn } from '../../utils/cn';
import type { OnboardingPricing, OnboardingHours, SlotDuration } from '../../types';

// Days ordered Monday to Sunday
const DAYS_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon, Tue, Wed, Thu, Fri, Sat, Sun
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_FULL_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const DURATION_OPTIONS: { value: SlotDuration; label: string }[] = [
  { value: 60, label: '60 min' },
  { value: 90, label: '90 min' },
  { value: 120, label: '120 min' },
];

interface TimeRange {
  start_time: string;
  end_time: string;
  price: number;
}

interface PricingStepProps {
  data: OnboardingPricing;
  operatingHours: OnboardingHours[];
  onUpdate: (data: OnboardingPricing) => void;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}

// Helper to create smart default periods (morning, afternoon, evening)
function createDefaultPeriods(openHour: number, closeHour: number): TimeRange[] {
  const totalHours = closeHour - openHour;

  if (totalHours <= 4) {
    // Very short day - just one period
    return [{
      start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
      end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
      price: 30
    }];
  }

  if (totalHours <= 8) {
    // Medium day - two periods
    const midPoint = openHour + Math.floor(totalHours / 2);
    return [
      {
        start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
        end_time: `${midPoint.toString().padStart(2, '0')}:00:00`,
        price: 25
      },
      {
        start_time: `${midPoint.toString().padStart(2, '0')}:00:00`,
        end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
        price: 35
      }
    ];
  }

  // Long day - three periods (morning, afternoon, evening)
  // Morning: opening until around 14:00
  // Afternoon: 14:00 - 18:00
  // Evening: 18:00 - closing

  const morningEnd = Math.max(openHour + 3, Math.min(14, closeHour));
  const eveningStart = Math.min(Math.max(18, openHour + 6), closeHour);
  const afternoonStart = morningEnd;
  const afternoonEnd = eveningStart;

  const periods: TimeRange[] = [];

  // Morning (lower price)
  if (openHour < morningEnd) {
    periods.push({
      start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
      end_time: `${morningEnd.toString().padStart(2, '0')}:00:00`,
      price: 20
    });
  }

  // Afternoon (medium price)
  if (afternoonStart < afternoonEnd) {
    periods.push({
      start_time: `${afternoonStart.toString().padStart(2, '0')}:00:00`,
      end_time: `${afternoonEnd.toString().padStart(2, '0')}:00:00`,
      price: 30
    });
  }

  // Evening (peak price)
  if (eveningStart < closeHour) {
    periods.push({
      start_time: `${eveningStart.toString().padStart(2, '0')}:00:00`,
      end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
      price: 40
    });
  }

  return periods.length > 0 ? periods : [{
    start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
    end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
    price: 30
  }];
}

export default function PricingStep({ data, operatingHours, onUpdate, onNext, onBack, onSkip }: PricingStepProps) {
  const [slotDurations, setSlotDurations] = useState<SlotDuration[]>(data.slot_durations || [90]);
  const [pricingType, setPricingType] = useState<'fixed' | 'dynamic'>(data.type);
  const [fixedPrice, setFixedPrice] = useState(data.fixed_price ? data.fixed_price / 100 : 30);
  const [durationError, setDurationError] = useState('');
  const [coverageError, setCoverageError] = useState('');

  // Find the first open day to select by default (in Monday-first order)
  const firstOpenDay = useMemo(() => {
    for (const weekday of DAYS_ORDER) {
      const dayHours = operatingHours.find((h) => h.weekday === weekday);
      if (dayHours && !dayHours.is_closed) {
        return weekday;
      }
    }
    return 1; // Default to Monday if all closed
  }, [operatingHours]);

  const [selectedDay, setSelectedDay] = useState(firstOpenDay);

  // Get time options for a specific day based on operating hours
  const getTimeOptionsForDay = (weekday: number): string[] => {
    const dayHours = operatingHours.find((h) => h.weekday === weekday);
    if (!dayHours || dayHours.is_closed) return [];

    const openHour = parseInt(dayHours.open_time.slice(0, 2));
    const closeHour = parseInt(dayHours.close_time.slice(0, 2));

    const options: string[] = [];
    for (let hour = openHour; hour <= closeHour; hour++) {
      options.push(`${hour.toString().padStart(2, '0')}:00`);
    }
    return options;
  };

  // Initialize day ranges based on operating hours with smart defaults
  const [dayRanges, setDayRanges] = useState<Record<number, TimeRange[]>>(() => {
    const initial: Record<number, TimeRange[]> = {};
    for (let i = 0; i < 7; i++) {
      const dayHours = operatingHours.find((h) => h.weekday === i);
      if (dayHours && !dayHours.is_closed) {
        const existingRules = data.dynamic_rules?.filter((r) => r.weekday === i);
        if (existingRules && existingRules.length > 0) {
          initial[i] = existingRules.map((r) => ({
            start_time: r.start_time,
            end_time: r.end_time,
            price: r.price / 100,
          }));
        } else {
          // Create smart default periods based on operating hours
          const openHour = parseInt(dayHours.open_time.slice(0, 2));
          const closeHour = parseInt(dayHours.close_time.slice(0, 2));
          initial[i] = createDefaultPeriods(openHour, closeHour);
        }
      } else {
        initial[i] = [];
      }
    }
    return initial;
  });

  const isDayClosed = (weekday: number): boolean => {
    const dayHours = operatingHours.find((h) => h.weekday === weekday);
    return !dayHours || dayHours.is_closed;
  };

  // Check if all operating hours are covered for a specific day
  const validateDayCoverage = (weekday: number, ranges: TimeRange[]): { covered: boolean; gaps: string[] } => {
    const dayHours = operatingHours.find((h) => h.weekday === weekday);
    if (!dayHours || dayHours.is_closed) return { covered: true, gaps: [] };

    const openHour = parseInt(dayHours.open_time.slice(0, 2));
    const closeHour = parseInt(dayHours.close_time.slice(0, 2));

    if (ranges.length === 0) {
      return { covered: false, gaps: [`${openHour}:00 - ${closeHour}:00`] };
    }

    // Sort ranges by start time
    const sortedRanges = [...ranges].sort((a, b) =>
      parseInt(a.start_time.slice(0, 2)) - parseInt(b.start_time.slice(0, 2))
    );

    const gaps: string[] = [];

    // Check gap at the beginning
    const firstStart = parseInt(sortedRanges[0].start_time.slice(0, 2));
    if (firstStart > openHour) {
      gaps.push(`${openHour}:00 - ${firstStart}:00`);
    }

    // Check gaps between ranges
    for (let i = 0; i < sortedRanges.length - 1; i++) {
      const currentEnd = parseInt(sortedRanges[i].end_time.slice(0, 2));
      const nextStart = parseInt(sortedRanges[i + 1].start_time.slice(0, 2));
      if (currentEnd < nextStart) {
        gaps.push(`${currentEnd}:00 - ${nextStart}:00`);
      }
    }

    // Check gap at the end
    const lastEnd = parseInt(sortedRanges[sortedRanges.length - 1].end_time.slice(0, 2));
    if (lastEnd < closeHour) {
      gaps.push(`${lastEnd}:00 - ${closeHour}:00`);
    }

    return { covered: gaps.length === 0, gaps };
  };

  // Get all uncovered days
  const getUncoveredDays = (): { weekday: number; gaps: string[] }[] => {
    const uncovered: { weekday: number; gaps: string[] }[] = [];
    for (let i = 0; i < 7; i++) {
      const { covered, gaps } = validateDayCoverage(i, dayRanges[i] || []);
      if (!covered) {
        uncovered.push({ weekday: i, gaps });
      }
    }
    return uncovered;
  };

  // Check for overlapping time ranges
  const checkOverlaps = (ranges: TimeRange[]): string[] => {
    if (ranges.length < 2) return [];

    const overlaps: string[] = [];
    const sortedRanges = [...ranges].sort((a, b) =>
      parseInt(a.start_time.slice(0, 2)) - parseInt(b.start_time.slice(0, 2))
    );

    for (let i = 0; i < sortedRanges.length - 1; i++) {
      const currentEnd = parseInt(sortedRanges[i].end_time.slice(0, 2));
      const nextStart = parseInt(sortedRanges[i + 1].start_time.slice(0, 2));

      if (currentEnd > nextStart) {
        overlaps.push(`${sortedRanges[i].start_time.slice(0, 5)}-${sortedRanges[i].end_time.slice(0, 5)} overlaps with ${sortedRanges[i + 1].start_time.slice(0, 5)}-${sortedRanges[i + 1].end_time.slice(0, 5)}`);
      }
    }

    return overlaps;
  };

  // Check if any day has overlaps
  const getDaysWithOverlaps = (): { weekday: number; overlaps: string[] }[] => {
    const daysWithOverlaps: { weekday: number; overlaps: string[] }[] = [];
    for (let i = 0; i < 7; i++) {
      const overlaps = checkOverlaps(dayRanges[i] || []);
      if (overlaps.length > 0) {
        daysWithOverlaps.push({ weekday: i, overlaps });
      }
    }
    return daysWithOverlaps;
  };

  const handleDurationToggle = (duration: SlotDuration) => {
    let newDurations: SlotDuration[];
    if (slotDurations.includes(duration)) {
      newDurations = slotDurations.filter((d) => d !== duration);
    } else {
      newDurations = [...slotDurations, duration].sort((a, b) => a - b);
    }
    setSlotDurations(newDurations);
    setDurationError('');
    onUpdate({ ...data, slot_durations: newDurations });
  };

  const handleTypeChange = (type: 'fixed' | 'dynamic') => {
    setPricingType(type);
    setCoverageError('');
    onUpdate({ ...data, type, slot_durations: slotDurations });
  };

  const handleFixedPriceChange = (value: number) => {
    setFixedPrice(value);
    onUpdate({ slot_durations: slotDurations, type: 'fixed', fixed_price: value * 100 });
  };

  const handleAddRange = () => {
    const dayHours = operatingHours.find((h) => h.weekday === selectedDay);
    if (!dayHours || dayHours.is_closed) return;

    const closeHour = parseInt(dayHours.close_time.slice(0, 2));
    const currentRanges = dayRanges[selectedDay] || [];
    const lastRange = currentRanges[currentRanges.length - 1];
    const startHour = lastRange ? parseInt(lastRange.end_time.slice(0, 2)) : parseInt(dayHours.open_time.slice(0, 2));
    const newEndHour = Math.min(startHour + 2, closeHour);

    if (startHour >= closeHour) return; // No more time available

    const updated = {
      ...dayRanges,
      [selectedDay]: [
        ...currentRanges,
        {
          start_time: `${startHour.toString().padStart(2, '0')}:00:00`,
          end_time: `${newEndHour.toString().padStart(2, '0')}:00:00`,
          price: 25,
        },
      ],
    };
    setDayRanges(updated);
    setCoverageError('');
    updateDynamicRules(updated);
  };

  const handleRemoveRange = (index: number) => {
    const updated = {
      ...dayRanges,
      [selectedDay]: dayRanges[selectedDay].filter((_, i) => i !== index),
    };
    setDayRanges(updated);
    updateDynamicRules(updated);
  };

  const handleRangeChange = (index: number, field: keyof TimeRange, value: string | number) => {
    const updated = {
      ...dayRanges,
      [selectedDay]: dayRanges[selectedDay].map((r, i) =>
        i === index ? { ...r, [field]: field === 'price' ? Number(value) : `${value}:00` } : r
      ),
    };
    setDayRanges(updated);
    setCoverageError('');
    updateDynamicRules(updated);
  };

  // Smart copy: expand first and last slots to cover different operating hours
  const copyToAllDays = () => {
    const sourceRanges = dayRanges[selectedDay];
    if (sourceRanges.length === 0) return;

    const sourceDayHours = operatingHours.find((h) => h.weekday === selectedDay);
    if (!sourceDayHours) return;

    const sourceOpenHour = parseInt(sourceDayHours.open_time.slice(0, 2));
    const sourceCloseHour = parseInt(sourceDayHours.close_time.slice(0, 2));

    const updated: Record<number, TimeRange[]> = {};

    for (let i = 0; i < 7; i++) {
      const dayHours = operatingHours.find((h) => h.weekday === i);
      if (dayHours && !dayHours.is_closed) {
        const targetOpenHour = parseInt(dayHours.open_time.slice(0, 2));
        const targetCloseHour = parseInt(dayHours.close_time.slice(0, 2));

        // Copy and adjust ranges
        const adjustedRanges = sourceRanges.map((range, index) => {
          let startHour = parseInt(range.start_time.slice(0, 2));
          let endHour = parseInt(range.end_time.slice(0, 2));

          // First slot: expand to cover earlier opening
          if (index === 0) {
            // Calculate the offset from source open hour
            const offsetFromOpen = startHour - sourceOpenHour;
            startHour = targetOpenHour + offsetFromOpen;
            // If target opens earlier, expand the first slot
            if (startHour > targetOpenHour) {
              startHour = targetOpenHour;
            }
          }

          // Last slot: expand to cover later closing
          if (index === sourceRanges.length - 1) {
            // Calculate the offset from source close hour
            const offsetFromClose = sourceCloseHour - endHour;
            endHour = targetCloseHour - offsetFromClose;
            // If target closes later, expand the last slot
            if (endHour < targetCloseHour) {
              endHour = targetCloseHour;
            }
          }

          // Clamp to valid range
          startHour = Math.max(startHour, targetOpenHour);
          endHour = Math.min(endHour, targetCloseHour);

          // Make sure we don't create invalid ranges
          if (startHour >= endHour) {
            return null;
          }

          return {
            ...range,
            start_time: `${startHour.toString().padStart(2, '0')}:00:00`,
            end_time: `${endHour.toString().padStart(2, '0')}:00:00`,
          };
        }).filter((r): r is TimeRange => r !== null);

        // If we have adjusted ranges, use them; otherwise create defaults
        if (adjustedRanges.length > 0) {
          updated[i] = adjustedRanges;
        } else {
          updated[i] = createDefaultPeriods(targetOpenHour, targetCloseHour);
        }
      } else {
        updated[i] = [];
      }
    }

    setDayRanges(updated);
    setCoverageError('');
    updateDynamicRules(updated);
  };

  const updateDynamicRules = (ranges: Record<number, TimeRange[]>) => {
    const rules: OnboardingPricing['dynamic_rules'] = [];
    for (let weekday = 0; weekday < 7; weekday++) {
      for (const range of ranges[weekday] || []) {
        rules.push({
          weekday,
          start_time: range.start_time,
          end_time: range.end_time,
          price: range.price * 100,
        });
      }
    }
    onUpdate({ slot_durations: slotDurations, type: 'dynamic', dynamic_rules: rules });
  };

  const handleNext = () => {
    if (slotDurations.length === 0) {
      setDurationError('Please select at least one slot duration');
      return;
    }

    // Validate for dynamic pricing
    if (pricingType === 'dynamic') {
      // Check for overlapping time slots
      const daysWithOverlaps = getDaysWithOverlaps();
      if (daysWithOverlaps.length > 0) {
        const dayNames = daysWithOverlaps.map(d => DAY_FULL_LABELS[d.weekday]).join(', ');
        setCoverageError(`Time slots overlap on: ${dayNames}. Please fix overlapping time ranges.`);
        return;
      }

      // Check for uncovered hours
      const uncoveredDays = getUncoveredDays();
      if (uncoveredDays.length > 0) {
        const dayNames = uncoveredDays.map(d => DAY_FULL_LABELS[d.weekday]).join(', ');
        setCoverageError(`Some hours are not covered on: ${dayNames}. Please ensure all operating hours have pricing rules.`);
        return;
      }
    }

    if (pricingType === 'fixed') {
      onUpdate({ slot_durations: slotDurations, type: 'fixed', fixed_price: fixedPrice * 100 });
    }
    onNext();
  };

  const handleSkip = () => {
    if (slotDurations.length === 0) {
      setDurationError('Please select at least one slot duration');
      return;
    }
    onSkip();
  };

  const timeOptionsForSelectedDay = getTimeOptionsForDay(selectedDay);
  const selectedDayHours = operatingHours.find((h) => h.weekday === selectedDay);
  const currentDayCoverage = validateDayCoverage(selectedDay, dayRanges[selectedDay] || []);
  const currentDayOverlaps = checkOverlaps(dayRanges[selectedDay] || []);

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-text mb-2">Booking Settings</h2>
      <p className="text-text-secondary mb-6">
        Configure slot durations and pricing. You can always change this later.
      </p>

      {/* Slot Duration Selection */}
      <Card className="mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-text">Slot Durations</h3>
          <span className="text-error">*</span>
        </div>
        <p className="text-sm text-text-secondary mb-4">
          Select the booking durations you want to offer. You can select multiple options.
        </p>

        <div className="flex gap-3">
          {DURATION_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => handleDurationToggle(option.value)}
              className={cn(
                'flex-1 py-4 px-6 rounded-lg border-2 transition-all font-medium',
                slotDurations.includes(option.value)
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-background-secondary text-text-secondary hover:border-primary/50'
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        {durationError && (
          <p className="mt-2 text-sm text-error">{durationError}</p>
        )}
      </Card>

      {/* Pricing Section */}
      <h3 className="text-lg font-semibold text-text mb-4">Set Pricing</h3>

      {/* Pricing Type Toggle */}
      <div className="flex gap-4 mb-6">
        <button
          onClick={() => handleTypeChange('fixed')}
          className={cn(
            'flex-1 p-4 rounded-lg border-2 transition-colors text-left',
            pricingType === 'fixed'
              ? 'border-primary bg-primary/5'
              : 'border-border hover:border-primary/50'
          )}
        >
          <div className="font-medium text-text mb-1">Fixed Price</div>
          <div className="text-sm text-text-secondary">
            Same price for all time slots
          </div>
        </button>

        <button
          onClick={() => handleTypeChange('dynamic')}
          className={cn(
            'flex-1 p-4 rounded-lg border-2 transition-colors text-left',
            pricingType === 'dynamic'
              ? 'border-primary bg-primary/5'
              : 'border-border hover:border-primary/50'
          )}
        >
          <div className="font-medium text-text mb-1">Dynamic Pricing</div>
          <div className="text-sm text-text-secondary">
            Different prices based on time and day
          </div>
        </button>
      </div>

      {pricingType === 'fixed' ? (
        <Card className="bg-background-secondary">
          <div className="flex items-center gap-2 mb-4">
            <Info className="w-4 h-4 text-primary" />
            <span className="text-sm text-text-secondary">
              This price applies to all booking slots
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary">
                &euro;
              </span>
              <input
                type="number"
                min="0"
                step="1"
                value={fixedPrice}
                onChange={(e) => handleFixedPriceChange(Number(e.target.value))}
                className="w-32 pl-8 pr-4 py-3 bg-background border border-border rounded-md text-xl font-semibold text-text focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <span className="text-text-secondary">per hour (60 min)</span>
          </div>
        </Card>
      ) : (
        <div>
          {/* Day Selector - Monday first */}
          <div className="flex gap-2 mb-4">
            {DAYS_ORDER.map((weekday) => {
              const closed = isDayClosed(weekday);
              const { covered } = validateDayCoverage(weekday, dayRanges[weekday] || []);
              const hasOverlaps = checkOverlaps(dayRanges[weekday] || []).length > 0;
              return (
                <button
                  key={weekday}
                  onClick={() => !closed && setSelectedDay(weekday)}
                  disabled={closed}
                  className={cn(
                    'px-4 py-2 rounded-lg font-medium transition-colors relative',
                    closed
                      ? 'bg-background-tertiary text-text-tertiary cursor-not-allowed'
                      : selectedDay === weekday
                        ? 'bg-primary text-white'
                        : 'bg-background-secondary text-text-secondary hover:bg-primary/10'
                  )}
                >
                  {DAY_LABELS[weekday]}
                  {!closed && hasOverlaps && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 bg-error rounded-full" />
                  )}
                  {!closed && !hasOverlaps && !covered && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 bg-warning rounded-full" />
                  )}
                </button>
              );
            })}
          </div>

          <Card className="bg-background-secondary">
            {isDayClosed(selectedDay) ? (
              <div className="text-center py-8 text-text-tertiary">
                This day is closed
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <span className="font-medium text-text">
                      {DAY_FULL_LABELS[selectedDay]} Pricing
                    </span>
                    {selectedDayHours && (
                      <span className="ml-2 text-sm text-text-secondary">
                        ({selectedDayHours.open_time.slice(0, 5)} - {selectedDayHours.close_time.slice(0, 5)})
                      </span>
                    )}
                  </div>
                  <button
                    onClick={copyToAllDays}
                    className="text-sm text-primary hover:text-primary-dark transition-colors"
                  >
                    Copy to all open days
                  </button>
                </div>

                <div className="space-y-3">
                  {dayRanges[selectedDay]?.map((range, index) => (
                    <div key={index} className="flex items-center gap-3">
                      <select
                        value={range.start_time.slice(0, 5)}
                        onChange={(e) => handleRangeChange(index, 'start_time', e.target.value)}
                        className="px-3 py-2 bg-background border border-border rounded-md text-text"
                      >
                        {timeOptionsForSelectedDay.map((time) => (
                          <option key={time} value={time}>
                            {time}
                          </option>
                        ))}
                      </select>

                      <span className="text-text-secondary">to</span>

                      <select
                        value={range.end_time.slice(0, 5)}
                        onChange={(e) => handleRangeChange(index, 'end_time', e.target.value)}
                        className="px-3 py-2 bg-background border border-border rounded-md text-text"
                      >
                        {timeOptionsForSelectedDay.map((time) => (
                          <option key={time} value={time}>
                            {time}
                          </option>
                        ))}
                      </select>

                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary text-sm">
                          &euro;
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={range.price}
                          onChange={(e) => handleRangeChange(index, 'price', e.target.value)}
                          className="w-20 pl-7 pr-2 py-2 bg-background border border-border rounded-md text-text focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                      </div>

                      {dayRanges[selectedDay].length > 1 && (
                        <button
                          onClick={() => handleRemoveRange(index)}
                          className="p-2 text-text-secondary hover:text-error hover:bg-error/10 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleAddRange}
                  className="mt-4 flex items-center gap-2 text-sm text-primary hover:text-primary-dark transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Add time range
                </button>

                {/* Overlap warning for current day */}
                {currentDayOverlaps.length > 0 && (
                  <div className="flex items-start gap-2 p-3 bg-error/10 rounded-md mt-4">
                    <AlertTriangle className="w-4 h-4 text-error flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-error">
                      <span className="font-medium">Overlapping time slots: </span>
                      {currentDayOverlaps.join(', ')}
                    </div>
                  </div>
                )}

                {/* Coverage warning for current day */}
                {currentDayOverlaps.length === 0 && !currentDayCoverage.covered && (
                  <div className="flex items-start gap-2 p-3 bg-warning/10 rounded-md mt-4">
                    <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-warning">
                      <span className="font-medium">Uncovered hours: </span>
                      {currentDayCoverage.gaps.join(', ')}
                    </div>
                  </div>
                )}
              </>
            )}
          </Card>

          {/* Coverage error */}
          {coverageError && (
            <div className="mt-4 p-3 bg-error/10 border border-error/20 rounded-lg">
              <p className="text-sm text-error">{coverageError}</p>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-between mt-8">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <div className="flex gap-3">
          <Button variant="ghost" onClick={handleSkip}>
            Skip for now
          </Button>
          <Button onClick={handleNext} size="lg">
            Complete Setup
          </Button>
        </div>
      </div>
    </div>
  );
}
