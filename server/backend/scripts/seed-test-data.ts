// Seed script for test data
import dotenv from 'dotenv';
dotenv.config();

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function seed() {
    console.log('🌱 Seeding test data...\n');

    // 1. Create test users
    console.log('Creating test users...');
    const { data: users, error: usersError } = await supabase
        .from('users')
        .insert([
            {
                first_name: 'John',
                last_name: 'Player',
                email: 'john@test.com',
                phone_number: '+1234567890',
                phone_verified_at: new Date().toISOString(),
                gender: 'MALE',
                role: 'USER',
                level: 5,
                points: 1200,
                trust_score: 8.5
            },
            {
                first_name: 'Maria',
                last_name: 'Garcia',
                email: 'maria@test.com',
                phone_number: '+1234567891',
                phone_verified_at: new Date().toISOString(),
                gender: 'FEMALE',
                role: 'USER',
                level: 6,
                points: 1500,
                trust_score: 9.0
            },
            {
                first_name: 'Carlos',
                last_name: 'Martinez',
                email: 'carlos@test.com',
                phone_number: '+1234567892',
                phone_verified_at: new Date().toISOString(),
                gender: 'MALE',
                role: 'USER',
                level: 4,
                points: 800,
                trust_score: 7.5
            },
            {
                first_name: 'Sofia',
                last_name: 'Rodriguez',
                email: 'sofia@test.com',
                phone_number: '+1234567893',
                phone_verified_at: new Date().toISOString(),
                gender: 'FEMALE',
                role: 'USER',
                level: 5,
                points: 1100,
                trust_score: 8.0
            },
            {
                first_name: 'Club',
                last_name: 'Owner',
                email: 'owner@padelclub.com',
                phone_number: '+1234567899',
                phone_verified_at: new Date().toISOString(),
                gender: 'MALE',
                role: 'CLUB_OWNER',
                level: 1,
                points: 0,
                trust_score: 10.0
            }
        ])
        .select();

    if (usersError) {
        console.error('Error creating users:', usersError);
        return;
    }
    console.log(`✅ Created ${users.length} users`);

    const clubOwner = users.find(u => u.role === 'CLUB_OWNER')!;
    const players = users.filter(u => u.role === 'USER');

    // 2. Create test club (Madrid location)
    console.log('\nCreating test club...');
    const { data: club, error: clubError } = await supabase
        .from('clubs')
        .insert({
            owner_user_id: clubOwner.id,
            name: 'Padel Club Madrid Centro',
            address: 'Calle Gran Vía 45',
            city: 'Madrid',
            country: 'Spain',
            timezone: 'Europe/Madrid',
            location: `SRID=4326;POINT(-3.7038 40.4168)`, // Madrid center
            is_active: true
        })
        .select()
        .single();

    if (clubError) {
        console.error('Error creating club:', clubError);
        return;
    }
    console.log(`✅ Created club: ${club.name}`);

    // 3. Create courts
    console.log('\nCreating courts...');
    const { data: courts, error: courtsError } = await supabase
        .from('courts')
        .insert([
            {
                club_id: club.id,
                name: 'Court 1 - Indoor Premium',
                type: 'INDOOR',
                is_active: true
            },
            {
                club_id: club.id,
                name: 'Court 2 - Indoor',
                type: 'INDOOR',
                is_active: true
            },
            {
                club_id: club.id,
                name: 'Court 3 - Outdoor',
                type: 'OUTDOOR',
                is_active: true
            },
            {
                club_id: club.id,
                name: 'Court 4 - Outdoor',
                type: 'OUTDOOR',
                is_active: true
            }
        ])
        .select();

    if (courtsError) {
        console.error('Error creating courts:', courtsError);
        return;
    }
    console.log(`✅ Created ${courts.length} courts`);

    // 4. Create open hours (7 days a week, 8 AM - 10 PM)
    console.log('\nCreating open hours...');
    const openHours = [];
    for (let weekday = 0; weekday <= 6; weekday++) {
        openHours.push({
            club_id: club.id,
            weekday,
            open_time: '08:00:00',
            close_time: '22:00:00'
        });
    }

    const { error: hoursError } = await supabase
        .from('club_open_hours')
        .insert(openHours);

    if (hoursError) {
        console.error('Error creating open hours:', hoursError);
        return;
    }
    console.log(`✅ Created open hours for 7 days`);

    // 5. Create pricing rules
    console.log('\nCreating pricing rules...');
    const pricingRules = [];

    // Default pricing for all courts: 40€ (4000 cents)
    pricingRules.push({
        club_id: club.id,
        court_id: null, // All courts
        weekday: null, // All days
        start_time: '08:00:00',
        end_time: '22:00:00',
        price_total: 4000, // 40€ in cents
        currency: 'EUR'
    });

    // Peak hours (18:00-21:00) weekdays: 52€ (5200 cents)
    for (let weekday = 1; weekday <= 5; weekday++) {
        pricingRules.push({
            club_id: club.id,
            court_id: null,
            weekday,
            start_time: '18:00:00',
            end_time: '21:00:00',
            price_total: 5200, // 52€
            currency: 'EUR'
        });
    }

    // Weekend premium: 48€ (4800 cents)
    for (let weekday of [0, 6]) {
        pricingRules.push({
            club_id: club.id,
            court_id: null,
            weekday,
            start_time: '08:00:00',
            end_time: '22:00:00',
            price_total: 4800, // 48€
            currency: 'EUR'
        });
    }

    // Indoor premium court 1: +8€ (800 cents extra)
    pricingRules.push({
        club_id: club.id,
        court_id: courts[0].id, // Court 1
        weekday: null,
        start_time: '08:00:00',
        end_time: '22:00:00',
        price_total: 4800, // 48€
        currency: 'EUR'
    });

    const { error: pricingError } = await supabase
        .from('pricing_rules')
        .insert(pricingRules);

    if (pricingError) {
        console.error('Error creating pricing rules:', pricingError);
        return;
    }
    console.log(`✅ Created ${pricingRules.length} pricing rules`);

    // 6. Generate slots for the next 7 days
    console.log('\nGenerating court slots for next 7 days...');
    const slots = [];
    const now = new Date();

    for (const court of courts) {
        for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
            const date = new Date(now);
            date.setDate(date.getDate() + dayOffset);
            date.setHours(8, 0, 0, 0);

            // Generate slots from 8:00 to 20:30 (last slot ends at 22:00)
            for (let hour = 8; hour <= 20; hour++) {
                for (let minute of [0, 30]) {
                    // Skip if we'd end after 22:00 (90 min slots)
                    if (hour === 20 && minute === 30) continue;

                    const startAt = new Date(date);
                    startAt.setHours(hour, minute, 0, 0);

                    // Skip past slots
                    if (startAt <= now) continue;

                    const endAt = new Date(startAt);
                    endAt.setMinutes(endAt.getMinutes() + 90);

                    slots.push({
                        court_id: court.id,
                        start_at: startAt.toISOString(),
                        end_at: endAt.toISOString(),
                        status: 'AVAILABLE'
                    });
                }
            }
        }
    }

    // Insert in batches to avoid hitting limits
    const batchSize = 100;
    for (let i = 0; i < slots.length; i += batchSize) {
        const batch = slots.slice(i, i + batchSize);
        const { error: slotsError } = await supabase
            .from('court_slots')
            .upsert(batch, {
                onConflict: 'court_id,start_at',
                ignoreDuplicates: true
            });

        if (slotsError) {
            console.error('Error creating slots batch:', slotsError);
        }
    }
    console.log(`✅ Generated ${slots.length} court slots`);

    // Summary
    console.log('\n📊 Test Data Summary:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`Users: ${users.length} (${players.length} players, 1 club owner)`);
    console.log(`Club: ${club.name}`);
    console.log(`Courts: ${courts.length}`);
    console.log(`Slots: ${slots.length} available`);
    console.log('\n👤 Test Players:');
    players.forEach(p => {
        console.log(`   - ${p.first_name} ${p.last_name} (Level ${p.level}, ${p.gender})`);
    });
    console.log(`\n🏢 Club Owner: ${clubOwner.email}`);
    console.log('\n✨ Seed complete!');
}

seed().catch(console.error);
