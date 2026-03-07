import { useState } from 'react';
import { Save } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import { useAuthStore } from '../../store/auth';
import { toast } from '../../store/toast';
import { useUpdateOperatingHours } from '../../hooks/mutations';
import { cn } from '../../utils/cn';
import type { OperatingHours } from '../../types';

const DAYS_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const hours = Math.floor(i / 2);
  const minutes = i % 2 === 0 ? '00' : '30';
  return `${hours.toString().padStart(2, '0')}:${minutes}`;
});

interface OperatingHoursSettingsProps {
  hours: OperatingHours[];
  onHoursChange: (hours: OperatingHours[]) => void;
}

export default function OperatingHoursSettings({ hours, onHoursChange }: OperatingHoursSettingsProps) {
  const { club } = useAuthStore();
  const updateHoursMutation = useUpdateOperatingHours(club?.id);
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

  const updateHour = (weekday: number, field: keyof OperatingHours, value: string | boolean) => {
    onHoursChange(
      hours.map((h) =>
        h.weekday === weekday ? { ...h, [field]: value } : h
      )
    );
    if (errors[weekday]) {
      setErrors((prev) => { const next = { ...prev }; delete next[weekday]; return next; });
    }
  };

  const handleSaveHours = async () => {
    if (!club) return;
    if (!validate()) return;

    try {
      const hoursToSave = hours
        .filter((h) => !h.is_closed)
        .map((h) => ({
          weekday: h.weekday,
          open_time: h.open_time.length === 5 ? `${h.open_time}:00` : h.open_time,
          close_time: h.close_time.length === 5 ? `${h.close_time}:00` : h.close_time,
        }));

      await updateHoursMutation.mutateAsync(hoursToSave);
      toast.success('Operating hours saved!');
    } catch {
      toast.error('Error saving operating hours');
    }
  };

  return (
    <Card>
      <h2 className="text-lg font-semibold text-text mb-4">Operating Hours</h2>
      <div className="space-y-3">
        {DAYS_ORDER.map((weekday) => {
          const h = hours.find((hour) => hour.weekday === weekday)!;
          return (
            <div
              key={weekday}
              className={cn(
                'flex items-center gap-4 p-3 rounded-lg border transition-colors',
                h.is_closed
                  ? 'bg-background-tertiary border-border'
                  : 'bg-background-secondary border-border'
              )}
            >
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!h.is_closed}
                  onChange={(e) => updateHour(weekday, 'is_closed', !e.target.checked)}
                  className="w-5 h-5 rounded border-border text-primary focus:ring-primary focus:ring-offset-0 cursor-pointer"
                />
                <span
                  className={cn(
                    'w-24 font-medium',
                    h.is_closed ? 'text-text-tertiary' : 'text-text'
                  )}
                >
                  {DAYS[weekday]}
                </span>
              </label>

              {!h.is_closed ? (
                <div className="flex flex-wrap items-center gap-4 flex-1">
                  <select
                    value={h.open_time}
                    onChange={(e) => updateHour(weekday, 'open_time', e.target.value)}
                    className="px-3 py-2 bg-background border border-border rounded-md text-text"
                  >
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={time}>
                        {time}
                      </option>
                    ))}
                  </select>

                  <span className="text-text-secondary">to</span>

                  <select
                    value={h.close_time}
                    onChange={(e) => updateHour(weekday, 'close_time', e.target.value)}
                    className="px-3 py-2 bg-background border border-border rounded-md text-text"
                  >
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={time}>
                        {time}
                      </option>
                    ))}
                  </select>

                  {errors[weekday] && (
                    <p className="text-sm text-error w-full">{errors[weekday]}</p>
                  )}
                </div>
              ) : (
                <span className="text-text-tertiary text-sm">Closed</span>
              )}
            </div>
          );
        })}
      </div>
      <div className="pt-6">
        <Button onClick={handleSaveHours} loading={updateHoursMutation.isPending}>
          <Save className="w-4 h-4 mr-2" />
          Save Operating Hours
        </Button>
      </div>
    </Card>
  );
}
