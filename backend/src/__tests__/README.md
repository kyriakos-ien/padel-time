# Backend Test Suite

This directory contains comprehensive tests for the PadelTime backend API.

## Setup

1. **Create test database**: Set up a separate Supabase project for testing (recommended) or use a local PostgreSQL database.

2. **Configure test environment**: Copy `.env.test.example` to `.env.test` and fill in your test database credentials:
   ```bash
   cp .env.test.example .env.test
   ```

3. **Install dependencies**: Make sure all dependencies are installed:
   ```bash
   npm install
   ```

## Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm test -- --coverage

# Run specific test file
npm test -- auth.service.test.ts

# Run tests matching a pattern
npm test -- --testNamePattern="should create private booking"
```

## Test Structure

```
__tests__/
├── setup.ts              # Global test setup
├── helpers/
│   ├── db.ts            # Database utilities (reset, setup)
│   ├── fixtures.ts      # Test data fixtures
│   └── mocks.ts         # Mock factories
├── services/            # Service unit/integration tests
├── controllers/         # API endpoint tests
├── middleware/          # Middleware tests
├── jobs/                # Background job tests
└── utils/               # Utility function tests
```

## Test Database

The test suite uses a **real test database** that gets reset between tests. This ensures:

- Real database behavior (PostGIS, constraints, transactions)
- Complete isolation between tests
- Fast execution (TRUNCATE is faster than schema recreation)

### Database Reset

Each test file should follow this pattern:

```typescript
import { setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';

describe('My Service', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetDatabase(); // Clean state for each test
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  // Tests...
});
```

## Test Types

### Unit Tests
- Fast execution
- Mock external dependencies (Stripe, Twilio)
- Test business logic in isolation
- Example: `pricing.service.test.ts`

### Integration Tests
- Use real test database
- Test database interactions
- Reset database between tests
- Example: `bookings.service.test.ts`, `events.service.test.ts`

### API Tests
- Full request/response cycle
- Use real test database
- Test authentication, validation, error handling
- Example: `auth.controller.test.ts`, `bookings.controller.test.ts`

## Writing Tests

### Test Naming
Use descriptive test names:
```typescript
it('should create private booking when slot is available', async () => {
  // Test implementation
});
```

### Using Fixtures
```typescript
import { testUsers, testClubs, createTestSlot } from '../helpers/fixtures';

const slot = createTestSlot(courtId, getFutureDate(25), 'AVAILABLE');
```

### Mocking External Services
```typescript
jest.mock('../../payments/stripe.service', () => ({
  createPaymentIntent: jest.fn().mockResolvedValue({
    id: 'pi_test_123',
    client_secret: 'pi_test_123_secret',
  }),
}));
```

## Coverage Goals

- **Services**: 90%+ coverage
- **Controllers**: 85%+ coverage
- **Middleware**: 95%+ coverage
- **Jobs**: 85%+ coverage
- **Utils**: 90%+ coverage

## Troubleshooting

### Tests failing with database connection errors
- Ensure `.env.test` is configured correctly
- Verify test database is accessible
- Check that migrations have been run on test database

### Tests timing out
- Increase timeout in `jest.config.js` if needed
- Check for long-running operations
- Ensure database is responsive

### Tests interfering with each other
- Ensure `resetDatabase()` is called in `beforeEach`
- Check for shared state between tests
- Verify mocks are reset between tests

## CI/CD

Tests should run automatically in CI/CD pipelines. Ensure:
- Test database credentials are set in CI environment
- `NODE_ENV=test` is set
- Test database is accessible from CI environment
