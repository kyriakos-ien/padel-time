import { useState } from 'react';
import StepIndicator from './StepIndicator';
import ClubDetailsStep from './ClubDetailsStep';
import OperatingHoursStep from './OperatingHoursStep';
import CourtsStep from './CourtsStep';
import PricingStep from './PricingStep';
import SuccessStep from './SuccessStep';
import { createClub, setClubHours, createPricingRule } from '../../api/clubs';
import { createCourt } from '../../api/courts';
import { useAuthStore } from '../../store/auth';
import type { CreateClubData, OnboardingHours, OnboardingCourt, OnboardingPricing } from '../../types';

const STEP_LABELS = ['Club Details', 'Hours', 'Courts', 'Pricing', 'Done'];

// Default operating hours (9am-11pm for all days)
const DEFAULT_HOURS: OnboardingHours[] = Array.from({ length: 7 }, (_, i) => ({
  weekday: i,
  open_time: '09:00:00',
  close_time: '23:00:00',
  is_closed: false,
}));

interface OnboardingWizardProps {
  onComplete: () => void;
}

export default function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const { addClub } = useAuthStore();
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Step data
  const [clubDetails, setClubDetails] = useState<Partial<CreateClubData>>({
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    latitude: 41.3851, // Default to Barcelona
    longitude: 2.1734,
  });
  const [operatingHours, setOperatingHours] = useState<OnboardingHours[]>(DEFAULT_HOURS);
  const [courts, setCourts] = useState<OnboardingCourt[]>([]);
  const [pricing, setPricing] = useState<OnboardingPricing>({ slot_durations: [90], type: 'fixed', fixed_price: 3000 });

  const handleComplete = async (skipPricing = false) => {
    setLoading(true);
    setError('');

    try {
      // 1. Create the club with slot_durations
      const club = await createClub({
        ...clubDetails,
        slot_durations: pricing.slot_durations,
      } as CreateClubData);

      // 2. Set operating hours
      const hoursToSet = operatingHours
        .filter((h) => !h.is_closed)
        .map((h) => ({
          weekday: h.weekday,
          open_time: h.open_time,
          close_time: h.close_time,
        }));
      if (hoursToSet.length > 0) {
        await setClubHours(club.id, hoursToSet);
      }

      // 3. Create courts
      for (const court of courts) {
        await createCourt(club.id, court);
      }

      // 4. Create pricing rules (if not skipped)
      if (!skipPricing) {
        if (pricing.type === 'fixed' && pricing.fixed_price) {
          // Create a single pricing rule for all times
          await createPricingRule(club.id, {
            start_time: '00:00:00',
            end_time: '23:59:00',
            price_total: pricing.fixed_price,
          });
        } else if (pricing.type === 'dynamic' && pricing.dynamic_rules) {
          // Create rules for each time range
          for (const rule of pricing.dynamic_rules) {
            await createPricingRule(club.id, {
              weekday: rule.weekday,
              start_time: rule.start_time,
              end_time: rule.end_time,
              price_total: rule.price,
            });
          }
        }
      }

      // Update auth store with the new club
      addClub(club);

      // Move to success step
      setCurrentStep(5);
    } catch (err: any) {
      console.error('Onboarding error:', err);
      setError(err.response?.data?.error || 'Failed to create club. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <ClubDetailsStep
            data={clubDetails}
            onUpdate={(data) => setClubDetails((prev) => ({ ...prev, ...data }))}
            onNext={() => setCurrentStep(2)}
          />
        );
      case 2:
        return (
          <OperatingHoursStep
            data={operatingHours}
            onUpdate={setOperatingHours}
            onNext={() => setCurrentStep(3)}
            onBack={() => setCurrentStep(1)}
          />
        );
      case 3:
        return (
          <CourtsStep
            data={courts}
            onUpdate={setCourts}
            onNext={() => setCurrentStep(4)}
            onBack={() => setCurrentStep(2)}
          />
        );
      case 4:
        return (
          <PricingStep
            data={pricing}
            operatingHours={operatingHours}
            onUpdate={setPricing}
            onNext={() => handleComplete(false)}
            onBack={() => setCurrentStep(3)}
            onSkip={() => handleComplete(true)}
          />
        );
      case 5:
        return (
          <SuccessStep
            clubName={clubDetails.name || 'Your club'}
            onComplete={onComplete}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-primary mb-2">Welcome to PadelTime</h1>
          <p className="text-text-secondary">Let's set up your club</p>
        </div>

        {/* Progress indicator */}
        {currentStep < 5 && (
          <StepIndicator
            currentStep={currentStep}
            totalSteps={4}
            stepLabels={STEP_LABELS.slice(0, 4)}
          />
        )}

        {/* Error message */}
        {error && (
          <div className="mb-6 p-4 bg-error/10 border border-error/20 rounded-lg text-error text-center">
            {error}
          </div>
        )}

        {/* Loading overlay */}
        {loading && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-8 text-center">
              <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-text">Setting up your club...</p>
            </div>
          </div>
        )}

        {/* Step content */}
        {renderStep()}
      </div>
    </div>
  );
}
