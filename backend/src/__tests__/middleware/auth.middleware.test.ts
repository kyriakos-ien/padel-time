import { Response, NextFunction } from 'express';
import { authenticate, requireRole, AuthRequest } from '../../middleware/auth.middleware';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import { testUsers } from '../helpers/fixtures';
import { UnauthorizedError } from '../../utils/errors';
import jwt from 'jsonwebtoken';

// Mock auth service
jest.mock('../../auth/auth.service', () => ({
  verifyToken: jest.fn(),
}));

describe('Auth Middleware', () => {
  let userId: string;
  let mockRequest: Partial<AuthRequest>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetDatabase();

    const { data: user } = await testSupabase
      .from('users')
      .insert(testUsers.user1)
      .select()
      .single();
    userId = user.id;

    mockRequest = {
      headers: {},
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('authenticate', () => {
    it('should attach user to request when token is valid', async () => {
      const token = jwt.sign(
        { userId, role: 'USER' },
        process.env.JWT_SECRET || 'test-jwt-secret'
      );

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      const { verifyToken } = require('../../auth/auth.service');
      verifyToken.mockReturnValue({ userId, role: 'USER' });

      await authenticate(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.userId).toBe(userId);
      expect(mockNext).toHaveBeenCalled();
    });

    it('should throw error when token is missing', async () => {
      mockRequest.headers = {};

      await authenticate(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('should throw error when token format is invalid', async () => {
      mockRequest.headers = {
        authorization: 'InvalidFormat token',
      };

      await authenticate(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('should throw error when token is invalid', async () => {
      mockRequest.headers = {
        authorization: 'Bearer invalid-token',
      };

      const { verifyToken } = require('../../auth/auth.service');
      verifyToken.mockImplementation(() => {
        throw new UnauthorizedError('Invalid token');
      });

      await authenticate(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('should throw error when user does not exist', async () => {
      const token = jwt.sign(
        { userId: '00000000-0000-0000-0000-000000000000', role: 'USER' },
        process.env.JWT_SECRET || 'test-jwt-secret'
      );

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      const { verifyToken } = require('../../auth/auth.service');
      verifyToken.mockReturnValue({
        userId: '00000000-0000-0000-0000-000000000000',
        role: 'USER',
      });

      await authenticate(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('should throw error when user is deleted', async () => {
      // Soft delete user
      await testSupabase
        .from('users')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', userId);

      const token = jwt.sign(
        { userId, role: 'USER' },
        process.env.JWT_SECRET || 'test-jwt-secret'
      );

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      const { verifyToken } = require('../../auth/auth.service');
      verifyToken.mockReturnValue({ userId, role: 'USER' });

      await authenticate(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });
  });

  describe('requireRole', () => {
    it('should allow access when user has required role', () => {
      mockRequest.user = testUsers.user1 as AuthRequest['user'];
      mockRequest.userId = userId;

      const middleware = requireRole('USER');
      middleware(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should deny access when user does not have required role', () => {
      mockRequest.user = testUsers.user1 as AuthRequest['user'];
      mockRequest.userId = userId;

      const middleware = requireRole('CLUB_OWNER', 'ADMIN');
      middleware(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('should deny access when user is not authenticated', () => {
      mockRequest.user = undefined;
      mockRequest.userId = undefined;

      const middleware = requireRole('USER');
      middleware(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('should allow access when user has one of multiple required roles', async () => {
      const { data: owner } = await testSupabase
        .from('users')
        .insert(testUsers.clubOwner)
        .select()
        .single();
      expect(owner).toBeTruthy();

      mockRequest.user = owner as AuthRequest['user'];
      mockRequest.userId = owner!.id;

      const middleware = requireRole('CLUB_OWNER', 'ADMIN');
      middleware(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
    });
  });
});
