import { useState, useMemo } from 'react';
import { Save, Plus, Trash2, Clock, Info, AlertTriangle } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import { useAuthStore } from '../../store/auth';
import { toast } from '../../store/toast';
import { updateClub, createPricingRule, deletePricingRule } from '../../api/settings';
import { cn } from '../../utils/cn';
import { createDefaultPeriods, validateDayCoverage, checkOverlaps } from '../../utils/pricing';
import type { TimeRange } from '../../utils/pricing';
import type { OperatingHours, PricingRule, SlotDuration } from '../../types';

const DAYS_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const DURATION_OPTIONS: { value: SlotDuration; label: string }[] = [
  { value: 60, label: '60 min' },
  { value: 90, label: '90 min' },
  { value: 120, label: '120 min' },
];

interface PricingSettingsProps {
  hours: OperatingHours[];
  initialPricingRules: PricingRule[];
  initialSlotDurations: SlotDuration[];
}

export default function PricingSettings({ hours, initialPricingRules, initialSlotDurations }: PricingSettingsProps) {
  const { club, setClub } = useAuthStore();
  const [savingPricing, setSavingPricing] = useState(false);
  const [pricingRules, setPricingRules] = useState<PricingRule[]>(initialPricingRules);

  // Slot durations state
  const [slotDurations, setSlotDurations] = useState<SlotDuration[]>(initialSlotDurations);

  // Pricing state
  const [pricingType, setPricingType] = useState<'fixed' | 'dynamic'>(() => {
    if (initialPricingRules.length > 0 && initialPricingRules.some((r) => r.weekday !== null)) {
      return 'dynamic';
    }
    return 'fixed';
  });
  const [fixedPrice, setFixedPrice] = useState(() => {
    if (initialPricingRules.length > 0 && !initialPricingRules.some((r) => r.weekday !== null)) {
      return initialPricingRules[0].price_total / 100;
    }
    return 30;
  });
  const [selectedDay, setSelectedDay] = useState(1);
  const [dayRanges, setDayRanges] = useState<Record<number, TimeRange[]>>(() => {
    if (initialPricingRules.length > 0 && initialPricingRules.some((r) => r.weekday !== null)) {
      const ranges: Record<number, TimeRange[]> = {};
      for (let i = 0; i < 7; i++) {
        const dayRules = initialPricingRules.filter((r) => r.weekday === i);
        if (dayRules.length > 0) {
          ranges[i] = dayRules.map((r) => ({
            start_time: r.start_time,
            end_time: r.end_time,
            price: r.price_total / 100,
          }));
        } else {
          ranges[i] = [];
        }
      }
      return ranges;
    }
    return initializeDayRangesFromHours(hours);
  });

  function initializeDayRangesFromHours(operatingHours: OperatingHours[]): Record<number, TimeRange[]> {
    const ranges: Record<number, TimeRange[]> = {};
    for (let i = 0; i < 7; i++) {
      const dayHours = operatingHours.find((h) => h.weekday === i);
      if (dayHours && !dayHours.is_closed) {
        const openHour = parseInt(dayHours.open_time.slice(0, 2));
        const closeHour = parseInt(dayHours.close_time.slice(0, 2));
        ranges[i] = createDefaultPeriods(openHour, closeHour);
      } else {
        ranges[i] = [];
      }
    }
    return ranges;
  }

  const handleDurationToggle = (duration: SlotDuration) => {
    if (slotDurations.includes(duration)) {
      if (slotDurations.length > 1) {
        setSlotDurations(slotDurations.filter((d) => d !== duration));
      }
    } else {
      setSlotDurations([...slotDurations, duration].sort((a, b) => a - b));
    }
  };

  const getTimeOptionsForDay = (weekday: number): string[] => {
    const dayHours = hours.find((h) => h.weekday === weekday);
    if (!dayHours || dayHours.is_closed) return [];

    const openHour = parseInt(dayHours.open_time.slice(0, 2));
    const closeHour = parseInt(dayHours.close_time.slice(0, 2));

    const options: string[] = [];
    for (let hour = openHour; hour <= closeHour; hour++) {
      options.push(`${hour.toString().padStart(2, '0')}:00`);
    }
    return options;
  };

  const isDayClosed = (weekday: number): boolean => {
    const dayHours = hours.find((h) => h.weekday === weekday);
    return !dayHours || dayHours.is_closed;
  };

  const handleAddRange = () => {
    const dayHours = hours.find((h) => h.weekday === selectedDay);
    if (!dayHours || dayHours.is_closed) return;

    const closeHour = parseInt(dayHours.close_time.slice(0, 2));
    const currentRanges = dayRanges[selectedDay] || [];
    const lastRange = currentRanges[currentRanges.length - 1];
    const startHour = lastRange ? parseInt(lastRange.end_time.slice(0, 2)) : parseInt(dayHours.open_time.slice(0, 2));
    const newEndHour = Math.min(startHour + 2, closeHour);

    if (startHour >= closeHour) return;

    setDayRanges({
      ...dayRanges,
      [selectedDay]: [
        ...currentRanges,
        {
          start_time: `${startHour.toString().padStart(2, '0')}:00:00`,
          end_time: `${newEndHour.toString().padStart(2, '0')}:00:00`,
          price: 25,
        },
      ],
    });
  };

  const handleRemoveRange = (index: number) => {
    setDayRanges({
      ...dayRanges,
      [selectedDay]: dayRanges[selectedDay].filter((_, i) => i !== index),
    });
  };

  const handleRangeChange = (index: number, field: keyof TimeRange, value: string | number) => {
    setDayRanges({
      ...dayRanges,
      [selectedDay]: dayRanges[selectedDay].map((r, i) =>
        i === index ? { ...r, [field]: field === 'price' ? Number(value) : `${value}:00` } : r
      ),
    });
  };

  const copyToAllDays = () => {
    const sourceRanges = dayRanges[selectedDay];
    if (!sourceRanges || sourceRanges.length === 0) return;

    const sourceDayHours = hours.find((h) => h.weekday === selectedDay);
    if (!sourceDayHours) return;

    const sourceOpenHour = parseInt(sourceDayHours.open_time.slice(0, 2));
    const sourceCloseHour = parseInt(sourceDayHours.close_time.slice(0, 2));

    const updated: Record<number, TimeRange[]> = {};

    for (let i = 0; i < 7; i++) {
      const dayHours = hours.find((h) => h.weekday === i);
      if (dayHours && !dayHours.is_closed) {
        const targetOpenHour = parseInt(dayHours.open_time.slice(0, 2));
        const targetCloseHour = parseInt(dayHours.close_time.slice(0, 2));

        const adjustedRanges = sourceRanges.map((range, index) => {
          let startHour = parseInt(range.start_time.slice(0, 2));
          let endHour = parseInt(range.end_time.slice(0, 2));

          if (index === 0) {
            const offsetFromOpen = startHour - sourceOpenHour;
            startHour = targetOpenHour + offsetFromOpen;
            if (startHour > targetOpenHour) {
              startHour = targetOpenHour;
            }
          }

          if (index === sourceRanges.length - 1) {
            const offsetFromClose = sourceCloseHour - endHour;
            endHour = targetCloseHour - offsetFromClose;
            if (endHour < targetCloseHour) {
              endHour = targetCloseHour;
            }
          }

          startHour = Math.max(startHour, targetOpenHour);
          endHour = Math.min(endHour, targetCloseHour);

          if (startHour >= endHour) {
            return null;
          }

          return {
            ...range,
            start_time: `${startHour.toString().padStart(2, '0')}:00:00`,
            end_time: `${endHour.toString().padStart(2, '0')}:00:00`,
          };
        }).filter((r): r is TimeRange => r !== null);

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
  };

  const handleSavePricing = async () => {
    if (!club) return;
    setSavingPricing(true);

    const previousRules = [...pricingRules];

    try {
      const updatedClub = await updateClub(club.id, {
        slot_durations: slotDurations,
      });
      setClub({ ...club, ...updatedClub });

      for (const rule of pricingRules) {
        await deletePricingRule(rule.id);
      }

      const newRules: PricingRule[] = [];

      if (pricingType === 'fixed') {
        const rule = await createPricingRule(club.id, {
          start_time: '00:00:00',
          end_time: '23:59:00',
          price_total: Math.round(fixedPrice * 100),
          currency: 'EUR',
        });
        newRules.push(rule);
      } else {
        for (let weekday = 0; weekday < 7; weekday++) {
          const ranges = dayRanges[weekday] || [];
          for (const range of ranges) {
            const rule = await createPricingRule(club.id, {
              weekday,
              start_time: range.start_time,
              end_time: range.end_time,
              price_total: Math.round(range.price * 100),
              currency: 'EUR',
            });
            newRules.push(rule);
          }
        }
      }

      setPricingRules(newRules);
      toast.success('Pricing settings saved!');
    } catch {
      try {
        const restoredRules: PricingRule[] = [];
        for (const oldRule of previousRules) {
          const restored = await createPricingRule(club.id, {
            ...(oldRule.weekday != null && { weekday: oldRule.weekday }),
            start_time: oldRule.start_time,
            end_time: oldRule.end_time,
            price_total: oldRule.price_total,
            currency: oldRule.currency,
          });
          restoredRules.push(restored);
        }
        setPricingRules(restoredRules);
        toast.error('Error saving pricing. Previous rules have been restored.');
      } catch {
        setPricingRules([]);
        toast.error('Error saving pricing. Failed to restore previous rules — please reconfigure your pricing.');
      }
    } finally {
      setSavingPricing(false);
    }
  };

  const timeOptionsForSelectedDay = useMemo(() => getTimeOptionsForDay(selectedDay), [selectedDay, hours]);
  const selectedDayHours = useMemo(() => hours.find((h) => h.weekday === selectedDay), [selectedDay, hours]);
  const currentDayCoverage = useMemo(() => validateDayCoverage(selectedDay, dayRanges[selectedDay] || [], hours), [selectedDay, dayRanges, hours]);
  const currentDayOverlaps = useMemo(() => checkOverlaps(dayRanges[selectedDay] || []), [selectedDay, dayRanges]);

  return (
    <div className="space-y-6">
      {/* Slot Duration Selection */}
      <Card>
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-text">Slot Durations</h3>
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
      </Card>

      {/* Pricing Section */}
      <Card>
        <h3 className="text-lg font-semibold text-text mb-4">Set Pricing</h3>

        {/* Pricing Type Toggle */}
        <div className="flex gap-4 mb-6">
          <button
            onClick={() => setPricingType('fixed')}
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
            onClick={() => {
              setPricingType('dynamic');
              if (Object.keys(dayRanges).length === 0) {
                setDayRanges(initializeDayRangesFromHours(hours));
              }
            }}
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
          <div className="p-4 bg-background-secondary rounded-lg">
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
                  onChange={(e) => setFixedPrice(Number(e.target.value))}
                  className="w-32 pl-8 pr-4 py-3 bg-background border border-border rounded-md text-xl font-semibold text-text focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <span className="text-text-secondary">per hour (60 min)</span>
            </div>
          </div>
        ) : (
          <div>
            {/* Day Selector */}
            <div className="flex gap-2 mb-4">
              {DAYS_ORDER.map((weekday) => {
                const closed = isDayClosed(weekday);
                const { covered } = validateDayCoverage(weekday, dayRanges[weekday] || [], hours);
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

            <div className="p-4 bg-background-secondary rounded-lg">
              {isDayClosed(selectedDay) ? (
                <div className="text-center py-8 text-text-tertiary">
                  This day is closed
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <span className="font-medium text-text">
                        {DAYS[selectedDay]} Pricing
                      </span>
                      {selectedDayHours && (
                        <span className="ml-2 text-sm text-text-secondary">
                          ({selectedDayHours.open_time} - {selectedDayHours.close_time})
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

                        {(dayRanges[selectedDay]?.length || 0) > 1 && (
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
            </div>
          </div>
        )}

        <div className="pt-6">
          <Button onClick={handleSavePricing} loading={savingPricing}>
            <Save className="w-4 h-4 mr-2" />
            Save Pricing Settings
          </Button>
        </div>
      </Card>
    </div>
  );
}
