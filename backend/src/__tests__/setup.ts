import dotenv from 'dotenv';
import path from 'path';

// Load test environment variables
dotenv.config({ path: path.resolve(__dirname, '../../.env.test') });

// Set NODE_ENV to test if not already set
if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'test';
}

// Set default test environment variables if not provided
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
process.env.DEV_MODE = 'true'; // Enable dev mode for tests (fixed OTP codes)
process.env.SLOT_HOLD_DURATION_MINUTES = process.env.SLOT_HOLD_DURATION_MINUTES || '10';
process.env.DEFAULT_SEARCH_RADIUS_KM = process.env.DEFAULT_SEARCH_RADIUS_KM || '20';

// Global test timeout
jest.setTimeout(30000);

// Suppress console logs during tests (optional - uncomment if needed)
// global.console = {
//   ...console,
//   log: jest.fn(),
//   debug: jest.fn(),
//   info: jest.fn(),
//   warn: jest.fn(),
//   error: jest.fn(),
// };
