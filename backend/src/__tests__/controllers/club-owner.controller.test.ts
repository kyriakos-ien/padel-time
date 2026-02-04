import request from 'supertest';
import express, { Express } from 'express';
import { Request, Response, NextFunction } from 'express';
import clubOwnerRoutes from '../../club-owner/club-owner.controller';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { testUsers } from '../helpers/fixtures';

// Mock services
jest.mock('../../club-owner/club-owner.service', () => ({
  createClub: jest.fn(),
  getOwnerClubs: jest.fn(),
  getClubById: jest.fn(),
  updateClub: jest.fn(),
  createCourt: jest.fn(),
  getClubCourts: jest.fn(),
  updateCourt: jest.fn(),
  deleteCourt: jest.fn(),
  setClubOpenHours: jest.fn(),
  getClubOpenHours: jest.fn(),
  createPricingRule: jest.fn(),
  getClubPricingRules: jest.fn(),
  deletePricingRule: jest.fn(),
  getClubBookings: jest.fn(),
  getClubRevenue: jest.fn(),
  getClubPayouts: jest.fn(),
}));

// Mock auth middleware
jest.mock('../../middleware/auth.middleware', () => ({
  authenticate: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as { user?: unknown; userId?: string }).user = testUsers.clubOwner;
    (req as { user?: unknown; userId?: string }).userId = testUsers.clubOwner.id;
    next();
  }),
  requireRole: jest.fn(() => (_req: Request, _res: Response, next: NextFunction) => next()),
}));

describe('Club Owner Controller', () => {
  let app: Express;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/club-owner', authenticate, requireRole('CLUB_OWNER'), clubOwnerRoutes);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /club-owner/clubs', () => {
    it('should create new club', async () => {
      const { createClub } = require('../../club-owner/club-owner.service');
      createClub.mockResolvedValue({
        id: 'club_123',
        name: 'New Club',
      });

      const response = await request(app)
        .post('/club-owner/clubs')
        .send({
          name: 'New Club',
          address: '123 Street',
          city: 'City',
          country: 'USA',
          timezone: 'America/New_York',
          latitude: 40.7128,
          longitude: -74.0060,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.club).toBeDefined();
    });
  });

  describe('GET /club-owner/clubs', () => {
    it('should return owner clubs', async () => {
      const { getOwnerClubs } = require('../../club-owner/club-owner.service');
      getOwnerClubs.mockResolvedValue([
        { id: 'club_123', name: 'Test Club' },
      ]);

      const response = await request(app)
        .get('/club-owner/clubs')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.clubs).toBeDefined();
    });
  });
});
