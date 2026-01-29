import request from 'supertest';
import express, { Express } from 'express';
import authRoutes from '../../auth/auth.controller';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import { testUsers } from '../helpers/fixtures';

// Mock services
jest.mock('../../auth/auth.service', () => ({
  sendPhoneOTP: jest.fn(),
  verifyPhoneOTP: jest.fn(),
  signInWithApple: jest.fn(),
  signInWithGoogle: jest.fn(),
  completeGoogleSignUp: jest.fn(),
  signUpWithEmail: jest.fn(),
  loginWithEmail: jest.fn(),
}));

describe('Auth Controller', () => {
  let app: Express;

  beforeAll(async () => {
    await setupTestDatabase();
    app = express();
    app.use(express.json());
    app.use('/auth', authRoutes);
  });

  beforeEach(async () => {
    await resetDatabase();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('POST /auth/phone/start', () => {
    it('should send OTP to phone number', async () => {
      const { sendPhoneOTP } = require('../../auth/auth.service');
      sendPhoneOTP.mockResolvedValue(undefined);

      const response = await request(app)
        .post('/auth/phone/start')
        .send({ phone_number: '+1234567890' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(sendPhoneOTP).toHaveBeenCalledWith('+1234567890');
    });

    it('should return error when phone number is missing', async () => {
      await request(app)
        .post('/auth/phone/start')
        .send({})
        .expect(400);
    });
  });

  describe('POST /auth/phone/verify', () => {
    it('should verify OTP and return user with token', async () => {
      const { verifyPhoneOTP } = require('../../auth/auth.service');
      verifyPhoneOTP.mockResolvedValue({
        user: testUsers.user1,
        token: 'test-token',
        isNewUser: true,
      });

      const response = await request(app)
        .post('/auth/phone/verify')
        .send({
          phone_number: '+1234567890',
          code: '123456',
          first_name: 'John',
          last_name: 'Doe',
          gender: 'MALE',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.user).toBeDefined();
      expect(response.body.token).toBe('test-token');
      expect(response.body.is_new_user).toBe(true);
    });

    it('should return error when OTP is invalid', async () => {
      const { verifyPhoneOTP } = require('../../auth/auth.service');
      const { UnauthorizedError } = require('../../utils/errors');
      verifyPhoneOTP.mockRejectedValue(new UnauthorizedError('Invalid code'));

      await request(app)
        .post('/auth/phone/verify')
        .send({
          phone_number: '+1234567890',
          code: '000000',
          first_name: 'John',
          last_name: 'Doe',
          gender: 'MALE',
        })
        .expect(401);
    });
  });

  describe('POST /auth/email/signup', () => {
    it('should create new user with email', async () => {
      const { signUpWithEmail } = require('../../auth/auth.service');
      signUpWithEmail.mockResolvedValue({
        user: testUsers.user1,
        token: 'test-token',
        isNewUser: true,
      });

      const response = await request(app)
        .post('/auth/email/signup')
        .send({
          email: 'new@test.com',
          password: 'password123',
          first_name: 'John',
          last_name: 'Doe',
          gender: 'MALE',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.user).toBeDefined();
      expect(response.body.token).toBe('test-token');
    });
  });

  describe('POST /auth/email/login', () => {
    it('should login user with email and password', async () => {
      const { loginWithEmail } = require('../../auth/auth.service');
      loginWithEmail.mockResolvedValue({
        user: testUsers.user1,
        token: 'test-token',
        isNewUser: false,
      });

      const response = await request(app)
        .post('/auth/email/login')
        .send({
          email: 'test@test.com',
          password: 'password123',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.user).toBeDefined();
      expect(response.body.token).toBe('test-token');
    });
  });
});
