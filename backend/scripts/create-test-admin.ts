// Create a test club owner with email/password auth
import dotenv from 'dotenv';
dotenv.config();

import bcrypt from 'bcrypt';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const TEST_EMAIL = 'admin@test.com';
const TEST_PASSWORD = 'password123';
const BCRYPT_ROUNDS = 10;

async function createTestAdmin() {
    console.log('🔐 Creating test club owner...\n');

    // Check if user already exists
    const { data: existingUser } = await supabase
        .from('users')
        .select('id, email, role')
        .eq('email', TEST_EMAIL)
        .single();

    if (existingUser) {
        // Update to club owner if not already
        if (existingUser.role !== 'CLUB_OWNER') {
            await supabase
                .from('users')
                .update({ role: 'CLUB_OWNER' })
                .eq('id', existingUser.id);
            console.log(`✅ Updated existing user to CLUB_OWNER role`);
        } else {
            console.log(`ℹ️  User already exists as CLUB_OWNER`);
        }
        console.log(`\n📧 Email: ${TEST_EMAIL}`);
        console.log(`🔑 Password: ${TEST_PASSWORD}`);
        return;
    }

    // Hash password
    const passwordHash = await bcrypt.hash(TEST_PASSWORD, BCRYPT_ROUNDS);

    // Create new user with CLUB_OWNER role
    const { data: newUser, error } = await supabase
        .from('users')
        .insert({
            first_name: 'Test',
            last_name: 'Admin',
            email: TEST_EMAIL,
            password_hash: passwordHash,
            phone_number: '+0000000000',
            phone_verified_at: new Date().toISOString(),
            gender: 'MALE',
            role: 'CLUB_OWNER',
            level: 1,
            points: 0,
            trust_score: 10.0
        })
        .select()
        .single();

    if (error) {
        console.error('❌ Error creating user:', error.message);
        return;
    }

    // Create auth identity
    await supabase.from('user_auth_identities').insert({
        user_id: newUser.id,
        provider: 'EMAIL',
        provider_subject: TEST_EMAIL
    });

    console.log(`✅ Created test club owner successfully!\n`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`📧 Email:    ${TEST_EMAIL}`);
    console.log(`🔑 Password: ${TEST_PASSWORD}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('\nUse these credentials to log in to the admin panel.');
}

createTestAdmin().catch(console.error);
