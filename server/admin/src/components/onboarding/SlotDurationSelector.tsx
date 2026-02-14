import { Clock } from 'lucide-react';
import Card from '../ui/Card';
import { cn } from '../../utils/cn';
import type { SlotDuration } from '../../types';

const DURATION_OPTIONS: { value: SlotDuration; label: string }[] = [
  { value: 60, label: '60 min' },
  { value: 90, label: '90 min' },
  { value: 120, label: '120 min' },
];

interface SlotDurationSelectorProps {
  slotDurations: SlotDuration[];
  onChange: (durations: SlotDuration[]) => void;
  error?: string;
}

export default function SlotDurationSelector({ slotDurations, onChange, error }: SlotDurationSelectorProps) {
  const handleToggle = (duration: SlotDuration) => {
    let newDurations: SlotDuration[];
    if (slotDurations.includes(duration)) {
      newDurations = slotDurations.filter((d) => d !== duration);
    } else {
      newDurations = [...slotDurations, duration].sort((a, b) => a - b);
    }
    onChange(newDurations);
  };

  return (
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
            onClick={() => handleToggle(option.value)}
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

      {error && (
        <p className="mt-2 text-sm text-error">{error}</p>
      )}
    </Card>
  );
}
