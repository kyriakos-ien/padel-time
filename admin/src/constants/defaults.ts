import type { OnboardingHours } from '../types';

export const DEFAULT_ONBOARDING_HOURS: OnboardingHours[] = Array.from({ length: 7 }, (_, i) => ({
  weekday: i,
  open_time: '09:00:00',
  close_time: '23:00:00',
  is_closed: false,
}));
