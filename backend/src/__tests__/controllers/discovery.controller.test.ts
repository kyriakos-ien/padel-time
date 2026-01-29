import request from 'supertest';
import express, { Express } from 'express';
import discoveryRoutes from '../../discovery/discovery.controller';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';

// Mock services
jest.mock('../../discovery/discovery.service', () => ({
  findNearbyClubs: jest.fn(),
  getClubDetails: jest.fn(),
  getClubCourts: jest.fn(),
  getCourtSlots: jest.fn(),
}));

describe('Discovery Controller', () => {
  let app: Express;

  beforeAll(async () => {
    await setupTestDatabase();
    app = express();
    app.use(express.json());
    app.use('/', discoveryRoutes);
    app.use('/clubs', discoveryRoutes);
  });

  beforeEach(async () => {
    await resetDatabase();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('GET /clubs/nearby', () => {
    it('should return nearby clubs', async () => {
      const { findNearbyClubs } = require('../../discovery/discovery.service');
      findNearbyClubs.mockResolvedValue([
        { id: 'club_123', name: 'Test Club', distance_km: 5.2 },
      ]);

      const response = await request(app)
        .get('/clubs/nearby')
        .query({ lat: 40.7128, lng: -74.0060, radius_km: 20 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.clubs).toBeDefined();
      expect(Array.isArray(response.body.clubs)).toBe(true);
    });
  });

  describe('GET /clubs/:id', () => {
    it('should return club details', async () => {
      const { getClubDetails } = require('../../discovery/discovery.service');
      getClubDetails.mockResolvedValue({
        id: 'club_123',
        name: 'Test Club',
      });

      const response = await request(app)
        .get('/clubs/club_123')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.club).toBeDefined();
    });
  });

  describe('GET /clubs/:id/courts', () => {
    it('should return club courts', async () => {
      const { getClubCourts } = require('../../discovery/discovery.service');
      getClubCourts.mockResolvedValue([
        { id: 'court_123', name: 'Court 1' },
      ]);

      const response = await request(app)
        .get('/clubs/club_123/courts')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.courts).toBeDefined();
    });
  });

  describe('GET /courts/:id/slots', () => {
    it('should return court slots', async () => {
      const { getCourtSlots } = require('../../discovery/discovery.service');
      getCourtSlots.mockResolvedValue([
        { id: 'slot_123', status: 'AVAILABLE' },
      ]);

      const response = await request(app)
        .get('/courts/court_123/slots')
        .query({
          from: new Date().toISOString(),
          to: new Date(Date.now() + 86400000).toISOString(),
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.slots).toBeDefined();
    });
  });
});
