// Database types matching PostgreSQL schema

export type UserRole = 'USER' | 'CLUB_OWNER' | 'ADMIN';
export type Gender = 'MALE' | 'FEMALE';
export type CourtType = 'INDOOR' | 'OUTDOOR';
export type SportType = 'PADEL' | 'TENNIS';
export type SlotStatus = 'AVAILABLE' | 'HELD' | 'RESERVED_PUBLIC' | 'BOOKED' | 'BLOCKED';
export type BookingType = 'PRIVATE' | 'PUBLIC_EVENT' | 'MANUAL';
export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED';
export type EventStatus = 'OPEN' | 'FULL' | 'CONFIRMED' | 'EXPIRED' | 'CANCELLED';
export type GenderRule = 'MIXED' | 'SAME_GENDER';
export type PaymentStatus = 'REQUIRES_ACTION' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
export type ParticipantStatus = 'ACTIVE' | 'CANCELLED' | 'NO_SHOW';
export type ParticipantTeam = 'TEAM1' | 'TEAM2';
export type MatchType = 'COMPETITIVE' | 'FRIENDLY';
export type MatchResultStatus = 'DRAFT' | 'SUBMITTED' | 'CONFIRMED' | 'DISPUTED';
export type PayoutStatus = 'PENDING' | 'PAID' | 'FAILED';
export type AuthProvider = 'PHONE' | 'APPLE' | 'GOOGLE' | 'EMAIL';
export type BookingPlayerStatus = 'filled' | 'reserved';

export interface User {
    id: string;
    first_name: string;
    last_name: string;
    email: string | null;
    phone_number: string;
    phone_verified_at: string;
    gender: Gender;
    role: UserRole;
    date_of_birth: string | null;
    avatar_url: string | null;
    strong_hand: string | null;
    preferred_court_side: string | null;
    preferred_time_of_day: string | null;
    level: number;
    points: number;
    trust_score: number;
    deleted_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface UserAuthIdentity {
    id: string;
    user_id: string;
    provider: AuthProvider;
    provider_subject: string;
    created_at: string;
}

export type SlotDuration = 60 | 90 | 120;

export interface Club {
    id: string;
    owner_user_id: string;
    name: string;
    description: string | null;
    address: string;
    city: string;
    country: string;
    postal_code: string | null;
    timezone: string;
    location: string; // GeoJSON
    phone: string | null;
    email: string | null;
    website: string | null;
    facebook_url: string | null;
    instagram_url: string | null;
    slot_durations: SlotDuration[];
    is_active: boolean;
    // Onboarding invite fields
    setup_completed: boolean;
    invite_token: string | null;
    invite_token_expires_at: string | null;
    invited_email: string | null;
    invited_at: string | null;
    invite_accepted_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface ClubGalleryImage {
    id: string;
    club_id: string;
    url: string;
    position: number;
    created_at: string;
}

export interface Court {
    id: string;
    club_id: string;
    name: string;
    type: CourtType;
    sport: SportType;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface ClubOpenHours {
    id: string;
    club_id: string;
    weekday: number;
    open_time: string;
    close_time: string;
    created_at: string;
}

export interface CourtSlot {
    id: string;
    court_id: string;
    start_at: string;
    end_at: string;
    status: SlotStatus;
    hold_expires_at: string | null;
    booking_id: string | null;
    event_id: string | null;
    created_at: string;
    updated_at: string;
}

export interface PricingRule {
    id: string;
    club_id: string;
    court_id: string | null;
    weekday: number | null;
    start_time: string;
    end_time: string;
    price_total: number;
    currency: string;
    created_at: string;
}

export interface ClubGuest {
    id: string;
    club_id: string;
    name: string;
    phone: string;
    email: string | null;
    notes: string | null;
    level: number | null;
    gender: Gender | null;
    linked_user_id: string | null;
    is_player: boolean;
    created_at: string;
    updated_at: string;
}

export interface Booking {
    id: string;
    type: BookingType;
    user_id: string | null;  // Nullable for manual bookings
    guest_id: string | null; // For manual/walk-in bookings
    club_id: string;
    court_id: string;
    slot_id: string;
    start_at: string;
    end_at: string;
    status: BookingStatus;
    price_total: number;
    currency: string;
    players_count: number | null;      // Number of players (1-4 for padel)
    checked_in_at: string | null;      // When players checked in
    reminder_sent_at: string | null;   // When reminder was sent
    series_id: string | null;          // Recurring booking series reference
    created_at: string;
    updated_at: string;
}

export type RecurrenceFrequency = 'daily' | 'weekly' | 'biweekly';
export type RecurrenceEndType = 'date' | 'count' | 'never';

export interface RecurrencePattern {
    frequency: RecurrenceFrequency;
    days_of_week?: number[];  // 0=Sunday, 1=Monday, etc.
    end_type: RecurrenceEndType;
    end_date?: string;        // YYYY-MM-DD, when end_type = 'date'
    count?: number;           // when end_type = 'count'
}

export interface RecurringBookingSeries {
    id: string;
    club_id: string;
    court_id: string;
    label: string;
    recurrence_pattern: RecurrencePattern;
    time: string;             // HH:MM in club timezone
    duration_minutes: number;
    start_date: string;
    customer_name: string;
    customer_phone: string;
    notes: string | null;
    players_count: number;
    created_by: string | null;
    created_at: string;
    updated_at: string;
}

export interface Event {
    id: string;
    booking_id: string;
    club_id: string;
    court_id: string;
    slot_id: string;
    creator_user_id: string;
    gender_rule: GenderRule;
    match_type: MatchType;
    required_level: number;
    join_deadline_at: string;
    slots_total: number;
    slots_filled: number;
    male_count: number;
    female_count: number;
    status: EventStatus;
    created_at: string;
    updated_at: string;
}

export interface EventParticipant {
    id: string;
    event_id: string;
    user_id: string | null;
    guest_id: string | null;
    team: ParticipantTeam | null;
    status: ParticipantStatus;
    payment_id: string | null;
    joined_at: string;
    cancelled_at: string | null;
}

export interface Payment {
    id: string;
    user_id: string;
    booking_id: string | null;
    event_id: string | null;
    amount: number;
    currency: string;
    status: PaymentStatus;
    stripe_payment_intent_id: string;
    stripe_refund_id: string | null;
    created_at: string;
    updated_at: string;
}

export interface Payout {
    id: string;
    club_id: string;
    week_start: string;
    week_end: string;
    amount_gross: number;
    amount_platform_fee: number;
    amount_net: number;
    status: PayoutStatus;
    stripe_transfer_id: string | null;
    created_at: string;
}

export interface MatchResult {
    id: string;
    event_id: string | null;
    booking_id: string | null;
    score: any; // JSONB
    status: MatchResultStatus;
    submitted_by_user_id: string;
    confirmed_by_user_ids: string[];
    created_at: string;
    updated_at: string;
}

export interface BookingPlayer {
    id: string;
    booking_id: string;
    guest_id: string | null;
    seat_number: number;
    status: BookingPlayerStatus;
    reserved_by: string | null;
    created_at: string;
}

export interface AuditLog {
    id: string;
    actor_user_id: string | null;
    action: string;
    entity_type: string;
    entity_id: string;
    metadata: any; // JSONB
    created_at: string;
}

export interface ClubStaff {
    id: string;
    club_id: string;
    user_id: string;
    invited_by_user_id: string | null;
    created_at: string;
}

export interface StaffInvite {
    id: string;
    club_id: string;
    invited_email: string;
    invite_token: string;
    invite_token_expires_at: string;
    invited_at: string;
    invited_by_user_id: string;
    accepted_at: string | null;
    accepted_by_user_id: string | null;
    created_at: string;
}

// Club access check result from check_club_access RPC
export interface ClubAccessResult {
    has_access: boolean;
    is_owner: boolean;
    is_staff: boolean;
    is_admin: boolean;
}

// Locked slot type returned by lock_slot_for_booking RPC
export interface LockedSlot {
    id: string;
    court_id: string;
    start_at: string;
    end_at: string;
    status: SlotStatus;
}

// Supabase Database type
export interface Database {
    public: {
        Tables: {
            users: { Row: User; Insert: Omit<User, 'id' | 'created_at' | 'updated_at'>; Update: Partial<User> };
            user_auth_identities: { Row: UserAuthIdentity; Insert: Omit<UserAuthIdentity, 'id' | 'created_at'>; Update: Partial<UserAuthIdentity> };
            clubs: { Row: Club; Insert: Omit<Club, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Club> };
            courts: { Row: Court; Insert: Omit<Court, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Court> };
            club_open_hours: { Row: ClubOpenHours; Insert: Omit<ClubOpenHours, 'id' | 'created_at'>; Update: Partial<ClubOpenHours> };
            court_slots: { Row: CourtSlot; Insert: Omit<CourtSlot, 'id' | 'created_at' | 'updated_at'>; Update: Partial<CourtSlot> };
            pricing_rules: { Row: PricingRule; Insert: Omit<PricingRule, 'id' | 'created_at'>; Update: Partial<PricingRule> };
            club_guests: { Row: ClubGuest; Insert: Omit<ClubGuest, 'id' | 'created_at' | 'updated_at'>; Update: Partial<ClubGuest> };
            bookings: { Row: Booking; Insert: Omit<Booking, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Booking> };
            events: { Row: Event; Insert: Omit<Event, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Event> };
            event_participants: { Row: EventParticipant; Insert: Omit<EventParticipant, 'id' | 'joined_at'>; Update: Partial<EventParticipant> };
            payments: { Row: Payment; Insert: Omit<Payment, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Payment> };
            payouts: { Row: Payout; Insert: Omit<Payout, 'id' | 'created_at'>; Update: Partial<Payout> };
            match_results: { Row: MatchResult; Insert: Omit<MatchResult, 'id' | 'created_at' | 'updated_at'>; Update: Partial<MatchResult> };
            audit_logs: { Row: AuditLog; Insert: Omit<AuditLog, 'id' | 'created_at'>; Update: Partial<AuditLog> };
            club_staff: { Row: ClubStaff; Insert: Omit<ClubStaff, 'id' | 'created_at'>; Update: Partial<ClubStaff> };
        };
        Functions: {
            lock_slot_for_booking: {
                Args: { slot_id: string };
                Returns: LockedSlot[];
            };
            find_nearby_clubs: {
                Args: { search_lat: number; search_lng: number; radius_meters: number };
                Returns: { id: string; name: string; address: string; city: string; country: string; distance_meters: number }[];
            };
            get_user_upcoming_bookings_count: {
                Args: { user_uuid: string };
                Returns: number;
            };
            can_user_join_event: {
                Args: { user_uuid: string; event_uuid: string };
                Returns: boolean;
            };
            check_club_access: {
                Args: { check_user_id: string; check_club_id: string };
                Returns: ClubAccessResult[];
            };
        };
    };
}
