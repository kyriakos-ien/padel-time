import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth';
import { getClubs, getClubHours, setClubHours, completeSetup } from '../api/clubs';
import { getCourts, updateCourt, createPricingRule } from '../api/courts';
import StepIndicator from '../components/onboarding/StepIndicator';
import OperatingHoursStep from '../components/onboarding/OperatingHoursStep';
import PricingStep from '../components/onboarding/PricingStep';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';
import { Loader2, CheckCircle, Building2 } from 'lucide-react';
import type { Club, Court, OnboardingHours, OnboardingPricing, CourtType, SportType } from '../types';

const STEP_LABELS = ['Hours', 'Courts', 'Pricing', 'Done'];

// Default operating hours (9am-11pm for all days)
const DEFAULT_HOURS: OnboardingHours[] = Array.from({ length: 7 }, (_, i) => ({
  weekday: i,
  open_time: '09:00:00',
  close_time: '23:00:00',
  is_closed: false,
}));

export default function SetupPage() {
  const navigate = useNavigate();
  const { setClub, setClubs } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [club, setClubData] = useState<Club | null>(null);
  const [courts, setCourts] = useState<Court[]>([]);
  const [currentStep, setCurrentStep] = useState(1);

  // Step data
  const [operatingHours, setOperatingHours] = useState<OnboardingHours[]>(DEFAULT_HOURS);
  const [courtEdits, setCourtEdits] = useState<{ [id: string]: { name: string; type: CourtType } }>({});
  const [pricing, setPricing] = useState<OnboardingPricing>({ slot_durations: [90], type: 'fixed', fixed_price: 3000 });

  // Load club and courts data
  useEffect(() => {
    const loadData = async () => {
      try {
        // Get clubs for this user
        const clubs = await getClubs();

        // Find the club that needs setup (setup_completed = false)
        const pendingClub = clubs.find(c => !c.setup_completed);

        if (!pendingClub) {
          // No pending setup, redirect to dashboard
          if (clubs.length > 0) {
            setClub(clubs[0]);
          }
          navigate('/');
          return;
        }

        setClubData(pendingClub);

        // Load existing hours if any
        try {
          const existingHours = await getClubHours(pendingClub.id);
          if (existingHours.length > 0) {
            // Convert to OnboardingHours format
            const hoursMap = new Map(existingHours.map(h => [h.weekday, h]));
            setOperatingHours(DEFAULT_HOURS.map(dh => {
              const existing = hoursMap.get(dh.weekday);
              return existing
                ? { ...dh, open_time: existing.open_time, close_time: existing.close_time, is_closed: false }
                : { ...dh, is_closed: true };
            }));
          }
        } catch {
          // No existing hours, use defaults
        }

        // Load courts
        const clubCourts = await getCourts(pendingClub.id);
        setCourts(clubCourts);

        // Initialize court edits with current names
        const edits: { [id: string]: { name: string; type: CourtType } } = {};
        clubCourts.forEach(court => {
          edits[court.id] = { name: court.name, type: court.type };
        });
        setCourtEdits(edits);
      } catch (err) {
        console.error('Failed to load setup data:', err);
        setError('Failed to load your club data. Please try refreshing.');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [navigate, setClub]);

  const handleCourtChange = (courtId: string, field: 'name' | 'type', value: string) => {
    setCourtEdits(prev => ({
      ...prev,
      [courtId]: { ...prev[courtId], [field]: value }
    }));
  };

  const handleComplete = async (skipPricing = false) => {
    if (!club) return;

    setSaving(true);
    setError('');

    try {
      // 1. Save operating hours
      const hoursToSet = operatingHours
        .filter(h => !h.is_closed)
        .map(h => ({
          weekday: h.weekday,
          open_time: h.open_time,
          close_time: h.close_time,
        }));
      if (hoursToSet.length > 0) {
        await setClubHours(club.id, hoursToSet);
      }

      // 2. Update court names
      for (const court of courts) {
        const edits = courtEdits[court.id];
        if (edits && (edits.name !== court.name || edits.type !== court.type)) {
          await updateCourt(court.id, { name: edits.name, type: edits.type });
        }
      }

      // 3. Create pricing rules (if not skipped)
      if (!skipPricing) {
        if (pricing.type === 'fixed' && pricing.fixed_price) {
          await createPricingRule(club.id, {
            start_time: '00:00:00',
            end_time: '23:59:00',
            price_total: pricing.fixed_price,
            currency: 'EUR',
          });
        } else if (pricing.type === 'dynamic' && pricing.dynamic_rules) {
          for (const rule of pricing.dynamic_rules) {
            await createPricingRule(club.id, {
              weekday: rule.weekday,
              start_time: rule.start_time,
              end_time: rule.end_time,
              price_total: rule.price,
              currency: 'EUR',
            });
          }
        }
      }

      // 4. Mark setup as complete
      const updatedClub = await completeSetup(club.id);

      // Update auth store
      setClub(updatedClub);
      const clubs = await getClubs();
      setClubs(clubs);

      // Move to success step
      setCurrentStep(4);
    } catch (err: any) {
      console.error('Setup error:', err);
      setError(err.response?.data?.error?.message || 'Failed to save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const renderCourtsStep = () => (
    <Card className="max-w-2xl mx-auto">
      <h2 className="text-xl font-bold text-text mb-2">Name Your Courts</h2>
      <p className="text-text-secondary mb-6">
        Give each court a recognizable name so your customers can easily identify them.
      </p>

      <div className="space-y-4">
        {courts.map((court, index) => (
          <div key={court.id} className="flex items-center gap-4 p-4 bg-background-secondary rounded-lg">
            <div className="flex-shrink-0 w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="text-primary font-semibold">{index + 1}</span>
            </div>
            <div className="flex-1">
              <Input
                value={courtEdits[court.id]?.name || court.name}
                onChange={(e) => handleCourtChange(court.id, 'name', e.target.value)}
                placeholder={`Court ${index + 1}`}
              />
            </div>
            <div>
              <select
                value={courtEdits[court.id]?.type || court.type}
                onChange={(e) => handleCourtChange(court.id, 'type', e.target.value)}
                className="px-3 py-2 bg-background border border-border rounded-md text-text focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="INDOOR">Indoor</option>
                <option value="OUTDOOR">Outdoor</option>
              </select>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-between mt-8">
        <Button variant="ghost" onClick={() => setCurrentStep(1)}>
          Back
        </Button>
        <Button onClick={() => setCurrentStep(3)}>
          Continue
        </Button>
      </div>
    </Card>
  );

  const renderSuccessStep = () => (
    <Card className="max-w-lg mx-auto text-center">
      <div className="w-20 h-20 bg-secondary/10 rounded-full flex items-center justify-center mx-auto mb-6">
        <CheckCircle className="w-10 h-10 text-secondary" />
      </div>
      <h2 className="text-2xl font-bold text-text mb-2">You're All Set!</h2>
      <p className="text-text-secondary mb-6">
        <strong>{club?.name}</strong> is now live and ready to accept bookings.
      </p>

      <div className="bg-background-secondary rounded-lg p-4 mb-6 text-left">
        <h3 className="font-semibold text-text mb-2">What's Next?</h3>
        <ul className="text-sm text-text-secondary space-y-2">
          <li>• View and manage bookings in the Calendar</li>
          <li>• Add more courts in the Courts section</li>
          <li>• Update pricing and hours in Settings</li>
        </ul>
      </div>

      <Button onClick={() => navigate('/')} className="w-full">
        Go to Dashboard
      </Button>
    </Card>
  );

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <OperatingHoursStep
            data={operatingHours}
            onUpdate={setOperatingHours}
            onNext={() => setCurrentStep(2)}
            onBack={() => {}} // No back on first step
          />
        );
      case 2:
        return renderCourtsStep();
      case 3:
        return (
          <PricingStep
            data={pricing}
            operatingHours={operatingHours}
            onUpdate={setPricing}
            onNext={() => handleComplete(false)}
            onBack={() => setCurrentStep(2)}
            onSkip={() => handleComplete(true)}
          />
        );
      case 4:
        return renderSuccessStep();
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-bold text-primary mb-2">Complete Your Setup</h1>
          <p className="text-text-secondary">
            {club?.name} - {club?.city}, {club?.country}
          </p>
        </div>

        {/* Progress indicator */}
        {currentStep < 4 && (
          <StepIndicator
            currentStep={currentStep}
            totalSteps={3}
            stepLabels={STEP_LABELS.slice(0, 3)}
          />
        )}

        {/* Error message */}
        {error && (
          <div className="mb-6 p-4 bg-error/10 border border-error/20 rounded-lg text-error text-center">
            {error}
          </div>
        )}

        {/* Saving overlay */}
        {saving && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-8 text-center">
              <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-text">Saving your settings...</p>
            </div>
          </div>
        )}

        {/* Step content */}
        {renderStep()}
      </div>
    </div>
  );
}
