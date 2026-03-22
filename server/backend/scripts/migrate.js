#!/usr/bin/env node

/**
 * Run a specific migration file against the database via Supabase.
 *
 * Uses SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from .env
 * Falls back to DATABASE_URL (direct Postgres) if available.
 *
 * Usage:
 *   npm run migrate -- 024_booking_notes.sql
 *   npm run migrate -- 024                        (prefix match)
 */

const fs = require('fs');
const path = require('path');

const migrationsDir = path.join(__dirname, '..', 'migrations');

function resolveMigration(arg) {
  const basename = path.basename(arg);

  // Exact match
  if (fs.existsSync(path.join(migrationsDir, basename))) {
    return basename;
  }

  // Prefix match (e.g. "024" matches "024_booking_notes.sql")
  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();
  const match = files.find(f => f.startsWith(basename));
  if (match) return match;

  return null;
}

function listMigrations() {
  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();
  files.forEach(f => console.log(`  ${f}`));
}

async function runWithPg(sql, migrationFile) {
  const { Client } = require('pg');
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    await client.query(sql);
    console.log(`Migration ${migrationFile} applied successfully.`);
  } finally {
    await client.end();
  }
}

async function runWithSupabase(sql, migrationFile) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Use the Supabase SQL endpoint (pg-meta)
  const response = await fetch(`${url}/rest/v1/rpc/`, {
    method: 'POST',
    headers: {
      'apikey': key,
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
  });

  // pg-meta SQL endpoint
  const sqlResponse = await fetch(`${url}/pg/query`, {
    method: 'POST',
    headers: {
      'apikey': key,
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sql }),
  });

  if (!sqlResponse.ok) {
    // Try the older /pg endpoint format
    const altResponse = await fetch(`${url}/rest/v1/rpc/exec_sql`, {
      method: 'POST',
      headers: {
        'apikey': key,
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify({ sql }),
    });

    if (!altResponse.ok) {
      throw new Error(
        `Supabase SQL execution not available via REST API.\n` +
        `Please run the migration manually:\n\n` +
        `  1. Go to your Supabase Dashboard → SQL Editor\n` +
        `  2. Paste and run the contents of: migrations/${migrationFile}\n\n` +
        `Or set DATABASE_URL in your .env for direct Postgres access.`
      );
    }
  }

  console.log(`Migration ${migrationFile} applied successfully.`);
}

async function run() {
  const arg = process.argv[2];
  if (!arg) {
    console.error('Usage: npm run migrate -- <migration_file_or_prefix>\n');
    console.error('Available migrations:');
    listMigrations();
    process.exit(1);
  }

  const migrationFile = resolveMigration(arg);
  if (!migrationFile) {
    console.error(`No migration found matching: ${arg}\n`);
    console.error('Available migrations:');
    listMigrations();
    process.exit(1);
  }

  const filePath = path.join(migrationsDir, migrationFile);
  const sql = fs.readFileSync(filePath, 'utf8');

  console.log(`Running migration: ${migrationFile}`);
  console.log('---');

  // Prefer direct Postgres if available
  if (process.env.DATABASE_URL) {
    await runWithPg(sql, migrationFile);
    return;
  }

  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    await runWithSupabase(sql, migrationFile);
    return;
  }

  console.error('No database connection available.');
  console.error('Set either DATABASE_URL or SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

run().catch(err => {
  console.error(`Migration failed: ${err.message}`);
  process.exit(1);
});
