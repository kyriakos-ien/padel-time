import { cn } from '../../utils/cn';

interface PricingTypeToggleProps {
  type: 'fixed' | 'dynamic';
  onChange: (type: 'fixed' | 'dynamic') => void;
}

export default function PricingTypeToggle({ type, onChange }: PricingTypeToggleProps) {
  return (
    <div className="flex gap-4 mb-6">
      <button
        onClick={() => onChange('fixed')}
        className={cn(
          'flex-1 p-4 rounded-lg border-2 transition-colors text-left',
          type === 'fixed'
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
        onClick={() => onChange('dynamic')}
        className={cn(
          'flex-1 p-4 rounded-lg border-2 transition-colors text-left',
          type === 'dynamic'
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
  );
}
