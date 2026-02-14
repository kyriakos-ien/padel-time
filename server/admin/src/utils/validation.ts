/**
 * Email validation beyond HTML5 type="email"
 */
export function isValidEmail(email: string): boolean {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return re.test(email.trim());
}

/**
 * Phone number validation - expects digits (and optional spaces) after dial code.
 * Most European numbers are 7-12 digits after the country code.
 */
export function isValidPhone(phone: string): boolean {
  // Strip dial code prefix, spaces, dashes, parens
  const digits = phone.replace(/[\s\-()]/g, '').replace(/^\+\d{1,4}/, '');
  return digits.length >= 6 && digits.length <= 15 && /^\d+$/.test(digits);
}

/**
 * Returns phone validation error message, or empty string if valid.
 */
export function getPhoneError(phone: string): string {
  if (!phone.trim()) return '';
  const digits = phone.replace(/[\s\-()]/g, '').replace(/^\+\d{1,4}/, '');
  if (!/^\d*$/.test(digits)) return 'Phone number should only contain digits';
  if (digits.length < 6) return 'Phone number is too short';
  if (digits.length > 15) return 'Phone number is too long';
  return '';
}

/**
 * Password strength: returns { score: 0-4, label, color }
 */
export function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  if (!password) return { score: 0, label: '', color: '' };

  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  // Cap at 4
  score = Math.min(score, 4);

  const levels: Record<number, { label: string; color: string }> = {
    0: { label: '', color: '' },
    1: { label: 'Weak', color: 'bg-red-500' },
    2: { label: 'Fair', color: 'bg-amber-500' },
    3: { label: 'Good', color: 'bg-blue-500' },
    4: { label: 'Strong', color: 'bg-green-500' },
  };

  return { score, ...levels[score] };
}

/**
 * Coordinate validation
 */
export function isValidLatitude(lat: number): boolean {
  return lat >= -90 && lat <= 90;
}

export function isValidLongitude(lng: number): boolean {
  return lng >= -180 && lng <= 180;
}
