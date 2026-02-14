import { useState } from 'react';
import { Info } from 'lucide-react';
import Button from '../ui/Button';
import Card from '../ui/Card';
import SlotDurationSelector from './SlotDurationSelector';
import PricingTypeToggle from './PricingTypeToggle';
import DynamicPricingEditor from './DynamicPricingEditor';
import {
  type TimeRange,
  createDefaultPeriods,
  DAY_FULL_LABELS,
  getUncoveredDays,
  getDaysWithOverlaps,
} from './pricingUtils';
import type { OnboardingPricing, OnboardingHours, SlotDuration } from '../../types';

interface PricingStepProps {
  data: OnboardingPricing;
  operatingHours: OnboardingHours[];
  onUpdate: (data: OnboardingPricing) => void;
  onNext: () => void;
  onBack: () => void;
  onSkip?: () => void;
}

export default function PricingStep({ data, operatingHours, onUpdate, onNext, onBack, onSkip }: PricingStepProps) {
  const [slotDurations, setSlotDurations] = useState<SlotDuration[]>(data.slot_durations || [90]);
  const [pricingType, setPricingType] = useState<'fixed' | 'dynamic'>(data.type);
  const [fixedPrice, setFixedPrice] = useState(data.fixed_price ? data.fixed_price / 100 : 30);
  const [durationError, setDurationError] = useState('');
  const [coverageError, setCoverageError] = useState('');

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

  const handleDurationChange = (newDurations: SlotDuration[]) => {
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

  const handleDynamicRulesChange = (ranges: Record<number, TimeRange[]>) => {
    setCoverageError('');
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

    if (pricingType === 'fixed' && (!fixedPrice || fixedPrice <= 0)) {
      setCoverageError('Please set a price greater than 0');
      return;
    }

    if (pricingType === 'dynamic') {
      const daysWithOverlaps = getDaysWithOverlaps(dayRanges);
      if (daysWithOverlaps.length > 0) {
        const dayNames = daysWithOverlaps.map(d => DAY_FULL_LABELS[d.weekday]).join(', ');
        setCoverageError(`Time slots overlap on: ${dayNames}. Please fix overlapping time ranges.`);
        return;
      }

      const uncoveredDays = getUncoveredDays(operatingHours, dayRanges);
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

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-text mb-2">Booking Settings</h2>
      <p className="text-text-secondary mb-6">
        Configure slot durations and pricing. You can always change this later.
      </p>

      <SlotDurationSelector
        slotDurations={slotDurations}
        onChange={handleDurationChange}
        error={durationError}
      />

      <h3 className="text-lg font-semibold text-text mb-4">Set Pricing</h3>

      <PricingTypeToggle type={pricingType} onChange={handleTypeChange} />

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
        <DynamicPricingEditor
          operatingHours={operatingHours}
          dayRanges={dayRanges}
          setDayRanges={setDayRanges}
          onRulesChange={handleDynamicRulesChange}
          coverageError={coverageError}
        />
      )}

      <div className="flex justify-between mt-8">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <div className="flex gap-3">
          {onSkip && (
            <Button variant="ghost" onClick={onSkip}>
              Skip for now
            </Button>
          )}
          <Button onClick={handleNext} size="lg">
            Complete Setup
          </Button>
        </div>
      </div>
    </div>
  );
}
