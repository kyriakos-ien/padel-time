import { useNavigate } from 'react-router-dom';
import { OnboardingWizard } from '../components/onboarding';

export default function OnboardingPage() {
  const navigate = useNavigate();

  const handleComplete = () => {
    navigate('/', { replace: true });
  };

  return <OnboardingWizard onComplete={handleComplete} />;
}
