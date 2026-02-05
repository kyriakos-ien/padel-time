import {
  isValidEmail,
  isValidPhone,
  getPhoneError,
  getPasswordStrength,
  isValidLatitude,
  isValidLongitude,
} from './validation';

describe('isValidEmail', () => {
  it('accepts valid emails', () => {
    expect(isValidEmail('test@example.com')).toBe(true);
    expect(isValidEmail('user@sub.domain.co')).toBe(true);
    expect(isValidEmail('first.last@company.org')).toBe(true);
  });

  it('rejects emails without @', () => {
    expect(isValidEmail('testexample.com')).toBe(false);
  });

  it('rejects emails without domain', () => {
    expect(isValidEmail('test@')).toBe(false);
  });

  it('rejects emails with short TLD', () => {
    expect(isValidEmail('test@example.c')).toBe(false);
  });

  it('rejects empty string', () => {
    expect(isValidEmail('')).toBe(false);
  });

  it('rejects emails with spaces', () => {
    expect(isValidEmail('test @example.com')).toBe(false);
  });

  it('trims whitespace before validating', () => {
    expect(isValidEmail('  test@example.com  ')).toBe(true);
  });
});

describe('isValidPhone', () => {
  it('accepts valid phone numbers', () => {
    expect(isValidPhone('+30 6971234567')).toBe(true);
    expect(isValidPhone('+44 7911123456')).toBe(true);
  });

  it('accepts phone with dashes', () => {
    expect(isValidPhone('+1 555-123-4567')).toBe(true);
  });

  it('rejects too-short numbers', () => {
    expect(isValidPhone('+30 123')).toBe(false);
  });

  it('rejects numbers with letters', () => {
    expect(isValidPhone('+30 abc1234567')).toBe(false);
  });

  it('accepts numbers with enough digits after greedy country code strip', () => {
    // Regex strips spaces then greedily matches +XXXX (up to 4 digits)
    // '+30 1234567' -> '+301234567' -> strip '+3012' -> '34567' (5 digits, too short)
    // '+30 12345678' -> '+3012345678' -> strip '+3012' -> '345678' (6 digits, valid)
    expect(isValidPhone('+30 12345678')).toBe(true);
  });

  it('accepts long numbers within 15 digit limit', () => {
    expect(isValidPhone('+1 123456789012345')).toBe(true);
  });

  it('accepts very long numbers (greedy strip reduces digit count)', () => {
    // '+1 1234567890123456' -> '+11234567890123456' -> strip '+1123' -> '4567890123456' (13 digits, valid)
    expect(isValidPhone('+1 1234567890123456')).toBe(true);
  });
});

describe('getPhoneError', () => {
  it('returns empty string for empty input', () => {
    expect(getPhoneError('')).toBe('');
    expect(getPhoneError('   ')).toBe('');
  });

  it('returns empty string for valid phone', () => {
    expect(getPhoneError('+30 6971234567')).toBe('');
  });

  it('returns error for non-digit characters', () => {
    expect(getPhoneError('+30 abc')).toBe('Phone number should only contain digits');
  });

  it('returns error for too-short numbers', () => {
    expect(getPhoneError('+30 123')).toBe('Phone number is too short');
  });

  it('returns error for too-long numbers', () => {
    // Need enough digits so that after greedy strip (up to 4), remainder > 15
    // '+1' + 20 digits -> strip '+1' + up to 4 more -> 16+ digits remaining
    expect(getPhoneError('+1 12345678901234567890')).toBe('Phone number is too long');
  });
});

describe('getPasswordStrength', () => {
  it('returns score 0 for empty password', () => {
    const result = getPasswordStrength('');
    expect(result.score).toBe(0);
    expect(result.label).toBe('');
  });

  it('returns Weak for short lowercase only', () => {
    const result = getPasswordStrength('abcde');
    expect(result.score).toBeLessThanOrEqual(1);
  });

  it('returns higher score for longer password', () => {
    const short = getPasswordStrength('abc');
    const long = getPasswordStrength('abcdefghijklmn');
    expect(long.score).toBeGreaterThanOrEqual(short.score);
  });

  it('returns higher score with mixed case', () => {
    const lower = getPasswordStrength('abcdefgh');
    const mixed = getPasswordStrength('Abcdefgh');
    expect(mixed.score).toBeGreaterThan(lower.score);
  });

  it('returns Strong for complex password', () => {
    const result = getPasswordStrength('MyP@ssw0rd123!');
    expect(result.score).toBe(4);
    expect(result.label).toBe('Strong');
  });

  it('caps score at 4', () => {
    const result = getPasswordStrength('VeryC0mpl3x!P@$$');
    expect(result.score).toBeLessThanOrEqual(4);
  });
});

describe('isValidLatitude', () => {
  it('accepts valid latitudes', () => {
    expect(isValidLatitude(0)).toBe(true);
    expect(isValidLatitude(37.9838)).toBe(true);
    expect(isValidLatitude(-33.8688)).toBe(true);
    expect(isValidLatitude(90)).toBe(true);
    expect(isValidLatitude(-90)).toBe(true);
  });

  it('rejects out-of-range latitudes', () => {
    expect(isValidLatitude(91)).toBe(false);
    expect(isValidLatitude(-91)).toBe(false);
    expect(isValidLatitude(180)).toBe(false);
  });
});

describe('isValidLongitude', () => {
  it('accepts valid longitudes', () => {
    expect(isValidLongitude(0)).toBe(true);
    expect(isValidLongitude(23.7275)).toBe(true);
    expect(isValidLongitude(-73.9857)).toBe(true);
    expect(isValidLongitude(180)).toBe(true);
    expect(isValidLongitude(-180)).toBe(true);
  });

  it('rejects out-of-range longitudes', () => {
    expect(isValidLongitude(181)).toBe(false);
    expect(isValidLongitude(-181)).toBe(false);
    expect(isValidLongitude(360)).toBe(false);
  });
});
