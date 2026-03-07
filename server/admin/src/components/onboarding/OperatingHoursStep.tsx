import { useState } from 'react';
import Button from '../ui/Button';
import { cn } from '../../utils/cn';
import type { OnboardingHours } from '../../types';

// Days ordered Monday to Sunday
const DAYS_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon, Tue, Wed, Thu, Fri, Sat, Sun
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const hours = Math.floor(i / 2);
  const minutes = i % 2 === 0 ? '00' : '30';
  return `${hours.toString().padStart(2, '0')}:${minutes}`;
});

interface OperatingHoursStepProps {
  data: OnboardingHours[];
  onUpdate: (data: OnboardingHours[]) => void;
  onNext: () => void;
  onBack: () => void;
}

export default function OperatingHoursStep({ data, onUpdate, onNext, onBack }: OperatingHoursStepProps) {
  const [hours, setHours] = useState<OnboardingHours[]>(data);
  const [errors, setErrors] = useState<Record<number, string>>({});

  const validate = () => {
    const newErrors: Record<number, string> = {};
    for (const h of hours) {
      if (!h.is_closed && h.open_time >= h.close_time) {
        newErrors[h.weekday] = 'Close time must be after open time';
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validate()) {
      onNext();
    }
  };

  const handleTimeChange = (weekday: number, field: 'open_time' | 'close_time', value: string) => {
    const updated = hours.map((h) =>
      h.weekday === weekday ? { ...h, [field]: value } : h
    );
    setHours(updated);
    onUpdate(updated);
    if (errors[weekday]) {
      setErrors((prev) => { const next = { ...prev }; delete next[weekday]; return next; });
    }
  };

  const handleClosedToggle = (weekday: number) => {
    const updated = hours.map((h) =>
      h.weekday === weekday ? { ...h, is_closed: !h.is_closed } : h
    );
    setHours(updated);
    onUpdate(updated);
  };

  const applyToAll = (sourceWeekday: number) => {
    const source = hours.find((h) => h.weekday === sourceWeekday);
    if (!source) return;

    const updated = hours.map((h) => ({
      ...h,
      open_time: source.open_time,
      close_time: source.close_time,
      is_closed: source.is_closed,
    }));
    setHours(updated);
    onUpdate(updated);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-text mb-2">Operating Hours</h2>
      <p className="text-text-secondary mb-6">Set your club's opening hours for each day</p>

      <div className="space-y-3">
        {DAYS_ORDER.map((weekday, index) => {
          const day = hours.find((h) => h.weekday === weekday)!;
          return (
            <div
              key={day.weekday}
              className={cn(
                'flex items-center gap-4 p-4 rounded-lg border transition-colors min-h-[75px]',
                day.is_closed ? 'bg-background-tertiary border-border' : 'bg-background-secondary border-border'
              )}
            >
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!day.is_closed}
                  onChange={() => handleClosedToggle(day.weekday)}
                  className="w-5 h-5 rounded border-border text-primary focus:ring-primary focus:ring-offset-0 cursor-pointer"
                />
                <span className={cn(
                  'w-24 font-medium',
                  day.is_closed ? 'text-text-tertiary' : 'text-text'
                )}>
                  {DAYS[day.weekday]}
                </span>
              </label>

              {!day.is_closed ? (
                <div className="flex flex-wrap items-center gap-4 flex-1">
                  <select
                    value={day.open_time}
                    onChange={(e) => handleTimeChange(day.weekday, 'open_time', e.target.value)}
                    className="px-3 py-2 bg-background border border-border rounded-md text-text"
                  >
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={`${time}:00`}>
                        {time}
                      </option>
                    ))}
                  </select>

                  <span className="text-text-secondary">to</span>

                  <select
                    value={day.close_time}
                    onChange={(e) => handleTimeChange(day.weekday, 'close_time', e.target.value)}
                    className="px-3 py-2 bg-background border border-border rounded-md text-text"
                  >
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={`${time}:00`}>
                        {time}
                      </option>
                    ))}
                  </select>

                  {index === 0 && (
                    <button
                      type="button"
                      onClick={() => applyToAll(day.weekday)}
                      className="ml-auto text-sm text-primary hover:text-primary-dark transition-colors"
                    >
                      Apply to all days
                    </button>
                  )}

                  {errors[day.weekday] && (
                    <p className="text-sm text-error w-full">{errors[day.weekday]}</p>
                  )}
                </div>
              ) : (
                <span className="text-text-tertiary text-sm">Closed</span>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-between mt-8">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={handleNext} size="lg">
          Next: Add Courts
        </Button>
      </div>
    </div>
  );
}
