import { createClient } from '@supabase/supabase-js';
import { Database } from '../../types/database';

// Test database client (uses test environment variables)
const testSupabaseUrl = process.env.SUPABASE_TEST_URL || process.env.SUPABASE_URL;
const testSupabaseServiceKey = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!testSupabaseUrl || !testSupabaseServiceKey) {
  throw new Error(
    'Test database credentials not found. Please set SUPABASE_TEST_URL and SUPABASE_TEST_SERVICE_ROLE_KEY in .env.test'
  );
}

export const testSupabase = createClient<Database>(
  testSupabaseUrl,
  testSupabaseServiceKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

// Table names in dependency order (for proper truncation)
const TABLES = [
  'audit_logs',
  'match_results',
  'event_participants',
  'events',
  'payments',
  'bookings',
  'court_slots',
  'courts',
  'club_open_hours',
  'pricing_rules',
  'clubs',
  'user_auth_identities',
  'users',
];

/**
 * Setup test database connection
 * Call this in beforeAll hooks
 */
export async function setupTestDatabase(): Promise<void> {
  // Verify connection
  const { error } = await testSupabase.from('users').select('id').limit(1);
  if (error && error.code !== 'PGRST116') {
    // PGRST116 is "no rows returned" which is fine
    throw new Error(`Failed to connect to test database: ${error.message}`);
  }
}

/**
 * Reset database by deleting all data from all tables
 * This ensures each test starts with a clean state
 */
export async function resetDatabase(): Promise<void> {
  // Delete in reverse dependency order to avoid foreign key violations
  const tablesInOrder = [...TABLES].reverse();

  for (const table of tablesInOrder) {
    // Delete all rows (Supabase doesn't support TRUNCATE directly)
    const { error } = await testSupabase.from(table).delete().neq('id', '00000000-0000-0000-0000-000000000000');
    
    if (error) {
      // If table doesn't exist or is empty, that's okay
      if (error.code !== 'PGRST116' && error.code !== '42P01') {
        console.warn(`Warning: Failed to reset table ${table}:`, error.message);
      }
    }
  }
}

/**
 * Seed test data if needed
 * Override this in specific test files for custom seeding
 */
export async function seedTestData(data?: {
  users?: any[];
  clubs?: any[];
  courts?: any[];
  [key: string]: any;
}): Promise<void> {
  if (!data) return;

  if (data.users) {
    for (const user of data.users) {
      await testSupabase.from('users').insert(user);
    }
  }

  if (data.clubs) {
    for (const club of data.clubs) {
      await testSupabase.from('clubs').insert(club);
    }
  }

  if (data.courts) {
    for (const court of data.courts) {
      await testSupabase.from('courts').insert(court);
    }
  }
}

/**
 * Cleanup test database
 * Call this in afterAll hooks
 */
export async function cleanupTestDatabase(): Promise<void> {
  await resetDatabase();
}

/**
 * Execute raw SQL (useful for complex operations)
 * Note: Supabase may not support all SQL operations via RPC
 */
export async function execSql(sql: string): Promise<void> {
  // This would require a custom RPC function in Supabase
  // For now, we'll use the Supabase client methods
  console.warn('execSql not fully implemented - use Supabase client methods instead');
}
