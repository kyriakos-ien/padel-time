import { createClient } from '@supabase/supabase-js';
import { Pool } from 'pg';
import { Database } from '../../types/database';
import * as path from 'path';
import * as fs from 'fs';

// ---------------------------------------------------------------------------
// Local PostgreSQL (direct connection)
// DATABASE_URL = postgresql://localhost:5432/padel_test (no credentials)
// ---------------------------------------------------------------------------
const databaseUrl = process.env.DATABASE_URL;
let pgPool: Pool | null = null;

if (databaseUrl) {
  pgPool = new Pool({
    connectionString: databaseUrl,
    max: 2,
    idleTimeoutMillis: 10000,
  });
}

// When true, resetDatabase() drops and recreates the DB (slow, use sparingly)
const recreateBeforeEachTest = process.env.TEST_DB_RECREATE_BEFORE_EACH_TEST === 'true';

// When true, setupTestDatabase() drops and recreates the DB once (per file or per run)
const recreateOnSetup =
  process.env.TEST_DB_RECREATE_ON_SETUP !== 'false' && Boolean(databaseUrl);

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
  'payouts',
  'clubs',
  'user_auth_identities',
  'users',
];

// ---------------------------------------------------------------------------
// Supabase client (for app code and test data)
// With local Postgres only (no Supabase), we skip Supabase and use pg only.
// ---------------------------------------------------------------------------
const testSupabaseUrl = process.env.SUPABASE_TEST_URL || process.env.SUPABASE_URL;
const testSupabaseServiceKey =
  process.env.SUPABASE_TEST_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasSupabase = Boolean(testSupabaseUrl && testSupabaseServiceKey);

if (!hasSupabase && !pgPool) {
  throw new Error(
    'Test database not configured. Set DATABASE_URL (e.g. postgresql://localhost:5432/padel_test) in .env.test.\n' +
      'Optionally set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY if using Supabase.'
  );
}

const _testSupabaseClient = hasSupabase
  ? createClient<Database>(testSupabaseUrl!, testSupabaseServiceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  : null;
/** Use in tests; typed as any so fixture inserts and single() results are accepted without strict DB generics. */
export const testSupabase = _testSupabaseClient as any;

/** Whether we are using local Postgres only (no Supabase). Tests use pg for queries when true. */
export const isLocalPostgresOnly = Boolean(pgPool && !hasSupabase);

/**
 * Derive maintenance URL (connect to "postgres" DB to run DROP/CREATE on padel_test).
 */
function getMaintenanceUrl(): string {
  if (!databaseUrl) throw new Error('DATABASE_URL is required for drop/recreate');
  try {
    const url = new URL(databaseUrl);
    url.pathname = '/postgres';
    return url.toString();
  } catch {
    const match = databaseUrl.match(/^(postgres(?:ql)?:\/\/[^/]+)(?:\/([^?]+))?/i);
    if (match) {
      const base = match[1];
      return `${base}/postgres`;
    }
  }
  throw new Error('Could not derive maintenance URL from DATABASE_URL');
}

/**
 * Get database name from DATABASE_URL (e.g. padel_test).
 */
function getTestDbName(): string {
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  try {
    const url = new URL(databaseUrl);
    const name = url.pathname.replace(/^\//, '').replace(/\/$/, '') || 'postgres';
    return name;
  } catch {
    const match = databaseUrl.match(/\/([^/?]+)(?:\?|$)/);
    return match ? match[1] : 'padel_test';
  }
}

/**
 * Migration SQL files to run after creating the DB (in order).
 */
function getMigrationPaths(): string[] {
  const backendRoot = path.resolve(__dirname, '../../../../');
  const sqlDir = path.join(backendRoot, 'sql');
  const migrationsDir = path.join(backendRoot, 'migrations');
  return [
    path.join(sqlDir, '001_complete_schema.sql'),
    path.join(sqlDir, '002_disable_rls.sql'),
    path.join(migrationsDir, '002_helper_functions.sql'),
    path.join(sqlDir, '004_update_find_nearby_clubs.sql'),
    path.join(sqlDir, '005_add_date_of_birth.sql'),
    path.join(sqlDir, '006_add_avatar_url.sql'),
  ];
}

/**
 * Run SQL files in order against the given client.
 */
async function runMigrations(client: import('pg').PoolClient): Promise<void> {
  const migrationPaths = getMigrationPaths();
  for (const filePath of migrationPaths) {
    if (!fs.existsSync(filePath)) continue;
    const sql = fs.readFileSync(filePath, 'utf8');
    await client.query(sql);
  }
}

/**
 * Drop and recreate the test database, then run migrations.
 * Connect to "postgres" to drop/create; then connect to padel_test and migrate.
 */
export async function recreateTestDatabase(): Promise<void> {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required for drop/recreate');
  }

  const dbName = getTestDbName();
  const maintenanceUrl = getMaintenanceUrl();
  const maintenancePool = new Pool({ connectionString: maintenanceUrl, max: 1 });

  try {
    const client = await maintenancePool.connect();
    try {
      // Terminate other connections to the test DB so we can drop it
      await client.query(`
        SELECT pg_terminate_backend(pid)
        FROM pg_stat_activity
        WHERE datname = $1 AND pid <> pg_backend_pid()
      `, [dbName]);
      await client.query(`DROP DATABASE IF EXISTS "${dbName}"`);
      await client.query(`CREATE DATABASE "${dbName}"`);
    } finally {
      client.release();
    }
  } finally {
    await maintenancePool.end();
  }

  // Close existing pool so we connect to the fresh DB
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
  pgPool = new Pool({
    connectionString: databaseUrl,
    max: 2,
    idleTimeoutMillis: 10000,
  });

  const client = await pgPool.connect();
  try {
    await runMigrations(client);
  } finally {
    client.release();
  }
}

/**
 * Reset database: either drop+recreate (when requested) or TRUNCATE.
 */
export async function resetDatabase(): Promise<void> {
  if (recreateBeforeEachTest && databaseUrl) {
    await recreateTestDatabase();
    return;
  }

  if (pgPool) {
    const client = await pgPool.connect();
    try {
      // Single TRUNCATE so one failure doesn't leave the transaction aborted; CASCADE handles FK order
      const tableList = TABLES.map((t) => `"${t}"`).join(', ');
      await client.query(`TRUNCATE TABLE ${tableList} RESTART IDENTITY CASCADE`);
    } catch (err: any) {
      if (err.code === '42P01') {
        // Table does not exist - try truncating only existing tables one by one (no transaction)
        for (const table of TABLES) {
          try {
            await client.query(`TRUNCATE TABLE "${table}" RESTART IDENTITY CASCADE`);
          } catch (e: any) {
            if (e.code !== '42P01') throw e;
          }
        }
      } else {
        throw err;
      }
    } finally {
      client.release();
    }
    return;
  }

  if (testSupabase) {
    for (const table of [...TABLES].reverse()) {
      const { error } = await testSupabase.from(table).delete().neq('id', '00000000-0000-0000-0000-000000000000');
      if (error && error.code !== 'PGRST116' && error.code !== '42P01') {
        console.warn(`Warning: Failed to reset table ${table}:`, error.message);
      }
    }
  }
}

/**
 * Setup test database: optionally drop+recreate once, then verify connection.
 */
export async function setupTestDatabase(): Promise<void> {
  if (recreateOnSetup && databaseUrl) {
    await recreateTestDatabase();
  } else if (pgPool) {
    const client = await pgPool.connect();
    try {
      const res = await client.query('SELECT 1');
      if (!res.rows.length) throw new Error('PostgreSQL connection check failed');
    } finally {
      client.release();
    }
  }

  if (testSupabase) {
    const { error } = await testSupabase.from('users').select('id').limit(1);
    if (error && error.code !== 'PGRST116') {
      throw new Error(`Failed to connect to Supabase: ${error.message}`);
    }
  }
  // When using local Postgres only, pg connection check above is enough
}

/**
 * Seed test data (requires testSupabase or pgPool).
 */
export async function seedTestData(data?: {
  users?: any[];
  clubs?: any[];
  courts?: any[];
  [key: string]: any;
}): Promise<void> {
  if (!data) return;
  if (testSupabase) {
    if (data.users) for (const user of data.users) await testSupabase.from('users').insert(user);
    if (data.clubs) for (const club of data.clubs) await testSupabase.from('clubs').insert(club);
    if (data.courts) for (const court of data.courts) await testSupabase.from('courts').insert(court);
  }
}

/**
 * Cleanup: reset and close pg pool.
 */
export async function cleanupTestDatabase(): Promise<void> {
  await resetDatabase();
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
}

/**
 * Run raw SQL (when DATABASE_URL / pg pool is used).
 */
export async function execSql(sql: string): Promise<void> {
  if (pgPool) {
    await pgPool.query(sql);
    return;
  }
  console.warn('execSql requires DATABASE_URL');
}
