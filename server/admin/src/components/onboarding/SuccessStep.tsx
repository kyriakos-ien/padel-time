import { CheckCircle } from 'lucide-react';
import Button from '../ui/Button';

interface SuccessStepProps {
  clubName: string;
  onComplete: () => void;
}

export default function SuccessStep({ clubName, onComplete }: SuccessStepProps) {
  return (
    <div className="max-w-md mx-auto text-center py-12">
      <div className="w-20 h-20 bg-secondary/10 rounded-full flex items-center justify-center mx-auto mb-6">
        <CheckCircle className="w-10 h-10 text-secondary" />
      </div>

      <h2 className="text-3xl font-bold text-text mb-3">You're all set!</h2>

      <p className="text-text-secondary mb-8">
        <span className="font-medium text-text">{clubName}</span> has been created successfully.
        You can now start managing your bookings and courts.
      </p>

      <div className="space-y-4">
        <Button onClick={onComplete} size="lg" className="w-full">
          Go to Dashboard
        </Button>

        <p className="text-sm text-text-tertiary">
          You can update your club settings anytime from the Settings page.
        </p>
      </div>
    </div>
  );
}
