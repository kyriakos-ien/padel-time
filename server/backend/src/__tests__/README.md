# Backend Test Suite

This directory contains comprehensive tests for the PadelTime backend API.

## Setup

### Local PostgreSQL (e.g. `padel_test`, no credentials)

The test suite uses a **local PostgreSQL** database (e.g. `padel_test`). The DB is **dropped and recreated** before each test file so every file runs against a fresh schema; migrations run automatically after recreate.

1. **Create the database once** (so it exists for the first drop):
   ```bash
   createdb padel_test
   # or: psql -c "CREATE DATABASE padel_test;"
   ```

2. **Configure test env**: Copy `.env.test.example` to `.env.test` and set:
   - `DATABASE_URL=postgresql://localhost:5432/padel_test` (no user/password if your local Postgres has no credentials)

   ```bash
   cp .env.test.example .env.test
   ```

3. **Install dependencies**:
   ```bash
   npm install
   ```

4. **Run tests**: The first time `setupTestDatabase()` runs, it will connect to the `postgres` DB, drop `padel_test`, recreate it, and run migrations from `sql/` and `migrations/`. Subsequent tests in the same file use `TRUNCATE` for speed unless you set `TEST_DB_RECREATE_BEFORE_EACH_TEST=true`.

**Optional – Supabase**: If you use Supabase (local or hosted), set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.test` as well. Otherwise tests use direct Postgres only.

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

- **Local PostgreSQL** (`DATABASE_URL`, e.g. `postgresql://localhost:5432/padel_test`):
  - The DB is **dropped and recreated** when `setupTestDatabase()` runs (once per test file by default).
  - Migrations from `sql/` and `migrations/` run automatically after recreate.
  - Between tests in the same file, `resetDatabase()` uses `TRUNCATE ... CASCADE` for speed.
- **Recreate before every single test**: Set `TEST_DB_RECREATE_BEFORE_EACH_TEST=true` in `.env.test` (slower).
- **Supabase** is optional; if set, the app and tests can use the Supabase client as well.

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
