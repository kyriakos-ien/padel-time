import { useState } from 'react';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import Card from '../ui/Card';
import { cn } from '../../utils/cn';
import type { OnboardingHours } from '../../types';
import {
  DAYS_ORDER,
  DAY_LABELS,
  DAY_FULL_LABELS,
  type TimeRange,
  isDayClosed,
  validateDayCoverage,
  checkOverlaps,
  createDefaultPeriods,
} from './pricingUtils';

interface DynamicPricingEditorProps {
  operatingHours: OnboardingHours[];
  dayRanges: Record<number, TimeRange[]>;
  setDayRanges: (ranges: Record<number, TimeRange[]>) => void;
  onRulesChange: (ranges: Record<number, TimeRange[]>) => void;
  coverageError?: string;
}

export default function DynamicPricingEditor({
  operatingHours,
  dayRanges,
  setDayRanges,
  onRulesChange,
  coverageError,
}: DynamicPricingEditorProps) {
  // Find the first open day to select by default
  const firstOpenDay = (() => {
    for (const weekday of DAYS_ORDER) {
      if (!isDayClosed(operatingHours, weekday)) return weekday;
    }
    return 1;
  })();

  const [selectedDay, setSelectedDay] = useState(firstOpenDay);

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

  const updateRanges = (updated: Record<number, TimeRange[]>) => {
    setDayRanges(updated);
    onRulesChange(updated);
  };

  const handleAddRange = () => {
    const dayHours = operatingHours.find((h) => h.weekday === selectedDay);
    if (!dayHours || dayHours.is_closed) return;

    const closeHour = parseInt(dayHours.close_time.slice(0, 2));
    const currentRanges = dayRanges[selectedDay] || [];
    const lastRange = currentRanges[currentRanges.length - 1];
    const startHour = lastRange ? parseInt(lastRange.end_time.slice(0, 2)) : parseInt(dayHours.open_time.slice(0, 2));
    const newEndHour = Math.min(startHour + 2, closeHour);

    if (startHour >= closeHour) return;

    updateRanges({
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
    updateRanges({
      ...dayRanges,
      [selectedDay]: dayRanges[selectedDay].filter((_, i) => i !== index),
    });
  };

  const handleRangeChange = (index: number, field: keyof TimeRange, value: string | number) => {
    updateRanges({
      ...dayRanges,
      [selectedDay]: dayRanges[selectedDay].map((r, i) =>
        i === index ? { ...r, [field]: field === 'price' ? Number(value) : `${value}:00` } : r
      ),
    });
  };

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

          if (startHour >= endHour) return null;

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

    updateRanges(updated);
  };

  const timeOptionsForSelectedDay = getTimeOptionsForDay(selectedDay);
  const selectedDayHours = operatingHours.find((h) => h.weekday === selectedDay);
  const currentDayCoverage = validateDayCoverage(operatingHours, selectedDay, dayRanges[selectedDay] || []);
  const currentDayOverlaps = checkOverlaps(dayRanges[selectedDay] || []);

  return (
    <div>
      {/* Day Selector - Monday first */}
      <div className="flex gap-2 mb-4">
        {DAYS_ORDER.map((weekday) => {
          const closed = isDayClosed(operatingHours, weekday);
          const { covered } = validateDayCoverage(operatingHours, weekday, dayRanges[weekday] || []);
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
        {isDayClosed(operatingHours, selectedDay) ? (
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
  );
}
