import { Check } from 'lucide-react';
import { cn } from '../../utils/cn';

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  stepLabels: string[];
}

export default function StepIndicator({ currentStep, totalSteps, stepLabels }: StepIndicatorProps) {
  return (
    <div className="flex items-center justify-center mb-8">
      {Array.from({ length: totalSteps }, (_, i) => i + 1).map((step, index) => (
        <div key={step} className="flex items-center">
          <div className="flex flex-col items-center">
            <div
              className={cn(
                'w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-colors',
                step < currentStep
                  ? 'bg-primary text-white'
                  : step === currentStep
                  ? 'bg-primary text-white'
                  : 'bg-background-secondary text-text-secondary border-2 border-border'
              )}
            >
              {step < currentStep ? (
                <Check className="w-5 h-5" />
              ) : (
                step
              )}
            </div>
            <span className={cn(
              'text-xs mt-2 whitespace-nowrap',
              step <= currentStep ? 'text-primary font-medium' : 'text-text-tertiary'
            )}>
              {stepLabels[index]}
            </span>
          </div>
          {index < totalSteps - 1 && (
            <div
              className={cn(
                'w-16 h-1 mx-2 rounded transition-colors',
                step < currentStep ? 'bg-primary' : 'bg-border'
              )}
            />
          )}
        </div>
      ))}
    </div>
  );
}
