import { createClient } from '@supabase/supabase-js';
import { Database } from '../types/database';
import dotenv from 'dotenv';
dotenv.config();


// Extract validated environment variables (TypeScript now knows these are strings)
const supabaseUrl = process.env.SUPABASE_URL as string;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY as string;

// Check for required environment variables and provide helpful error messages
const missingVars: string[] = [];
if (!process.env.SUPABASE_URL) missingVars.push('SUPABASE_URL');
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) missingVars.push('SUPABASE_SERVICE_ROLE_KEY');
if (!process.env.SUPABASE_ANON_KEY) missingVars.push('SUPABASE_ANON_KEY');

if (missingVars.length > 0) {
    throw new Error(
        `Missing Supabase environment variables: ${missingVars.join(', ')}\n` +
        `Please ensure these are set in your .env file in the backend directory.`
    );
}
// Service role client for backend operations (bypasses RLS)
export const supabase = createClient<Database>(
    supabaseUrl,
    supabaseServiceKey,
    {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    }
);

// Anon client for auth operations
export const supabaseAnon = createClient<Database>(
    supabaseUrl,
    supabaseAnonKey,
    {
        auth: {
            autoRefreshToken: true,
            persistSession: true
        }
    }
);

export default supabase;
