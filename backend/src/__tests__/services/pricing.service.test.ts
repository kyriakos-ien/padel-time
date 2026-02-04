import {
  calculateSlotPrice,
  validatePublicGamePrice,
  calculatePlatformFee,
  calculateJoinPrice,
} from '../../payments/pricing.service';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import { testClubs, testCourts, testPricingRules, getFutureDate } from '../helpers/fixtures';
import { BadRequestError } from '../../utils/errors';

describe('Pricing Service', () => {
  let clubId: string;
  let courtId: string;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetDatabase();

    const { data: club, error: clubError } = await testSupabase
      .from('clubs')
      .insert(testClubs.club1)
      .select()
      .single();
    if (clubError || !club) throw new Error(`Failed to seed club: ${clubError?.message ?? 'no data'}`);
    clubId = club.id;

    const { data: court, error: courtError } = await testSupabase
      .from('courts')
      .insert({
        ...testCourts.court1,
        club_id: clubId,
      })
      .select()
      .single();
    if (courtError || !court) throw new Error(`Failed to seed court: ${courtError?.message ?? 'no data'}`);
    courtId = court.id;
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('calculateSlotPrice', () => {
    it('should calculate price based on pricing rules', async () => {
      // Create pricing rule
      await testSupabase.from('pricing_rules').insert({
        ...testPricingRules.defaultRule,
        club_id: clubId,
        price_total: 4000,
      });

      const startTime = getFutureDate(25);
      const price = await calculateSlotPrice(clubId, courtId, startTime);

      expect(price.amount).toBe(4000);
      expect(price.currency).toBe('EUR');
    });

    it('should use most specific pricing rule', async () => {
      // Create general rule
      await testSupabase.from('pricing_rules').insert({
        ...testPricingRules.defaultRule,
        club_id: clubId,
        court_id: null,
        weekday: null,
        price_total: 3000,
      });

      // Create court-specific rule
      await testSupabase.from('pricing_rules').insert({
        ...testPricingRules.defaultRule,
        club_id: clubId,
        court_id: courtId,
        weekday: null,
        price_total: 4000,
      });

      const startTime = getFutureDate(25);
      const price = await calculateSlotPrice(clubId, courtId, startTime);

      // Should use court-specific rule (more specific)
      expect(price.amount).toBe(4000);
    });

    it('should throw error when no pricing rule found', async () => {
      const startTime = getFutureDate(25);

      await expect(
        calculateSlotPrice(clubId, courtId, startTime)
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('validatePublicGamePrice', () => {
    it('should return true when price is divisible by 4', () => {
      expect(validatePublicGamePrice(4000)).toBe(true);
      expect(validatePublicGamePrice(8000)).toBe(true);
      expect(validatePublicGamePrice(12000)).toBe(true);
    });

    it('should return false when price is not divisible by 4', () => {
      expect(validatePublicGamePrice(4001)).toBe(false);
      expect(validatePublicGamePrice(3999)).toBe(false);
      expect(validatePublicGamePrice(5000)).toBe(false);
    });
  });

  describe('calculatePlatformFee', () => {
    it('should calculate 10% platform fee by default', () => {
      process.env.STRIPE_PLATFORM_FEE_BPS = '1000'; // 10%
      const fee = calculatePlatformFee(4000);
      expect(fee).toBe(400); // 10% of 4000
    });

    it('should calculate custom platform fee', () => {
      process.env.STRIPE_PLATFORM_FEE_BPS = '500'; // 5%
      const fee = calculatePlatformFee(4000);
      expect(fee).toBe(200); // 5% of 4000
    });

    it('should floor the result', () => {
      process.env.STRIPE_PLATFORM_FEE_BPS = '333'; // 3.33%
      const fee = calculatePlatformFee(4000);
      // 4000 * 333 / 10000 = 133.2, floored to 133
      expect(fee).toBe(133);
    });
  });

  describe('calculateJoinPrice', () => {
    it('should calculate per-player price (total / 4)', () => {
      const joinPrice = calculateJoinPrice(4000);
      expect(joinPrice).toBe(1000); // 4000 / 4
    });

    it('should throw error when price is not divisible by 4', () => {
      expect(() => calculateJoinPrice(4001)).toThrow(BadRequestError);
      expect(() => calculateJoinPrice(3999)).toThrow(BadRequestError);
    });
  });
});
