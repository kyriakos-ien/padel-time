// Database types matching PostgreSQL schema

export type UserRole = 'USER' | 'CLUB_OWNER' | 'ADMIN';
export type Gender = 'MALE' | 'FEMALE';
export type CourtType = 'INDOOR' | 'OUTDOOR';
export type SlotStatus = 'AVAILABLE' | 'HELD' | 'RESERVED_PUBLIC' | 'BOOKED' | 'BLOCKED';
export type BookingType = 'PRIVATE' | 'PUBLIC_EVENT';
export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED';
export type EventStatus = 'OPEN' | 'FULL' | 'CONFIRMED' | 'EXPIRED' | 'CANCELLED';
export type GenderRule = 'MIXED' | 'SAME_GENDER';
export type PaymentStatus = 'REQUIRES_ACTION' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
export type ParticipantStatus = 'ACTIVE' | 'CANCELLED' | 'NO_SHOW';
export type ParticipantTeam = 'TEAM1' | 'TEAM2';
export type MatchType = 'COMPETITIVE' | 'FRIENDLY';
export type MatchResultStatus = 'DRAFT' | 'SUBMITTED' | 'CONFIRMED' | 'DISPUTED';
export type PayoutStatus = 'PENDING' | 'PAID' | 'FAILED';
export type AuthProvider = 'PHONE' | 'APPLE' | 'GOOGLE';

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

export interface Club {
    id: string;
    owner_user_id: string;
    name: string;
    address: string;
    city: string;
    country: string;
    timezone: string;
    location: string; // GeoJSON
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface Court {
    id: string;
    club_id: string;
    name: string;
    type: CourtType;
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

export interface Booking {
    id: string;
    type: BookingType;
    user_id: string;
    club_id: string;
    court_id: string;
    slot_id: string;
    start_at: string;
    end_at: string;
    status: BookingStatus;
    price_total: number;
    currency: string;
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
    user_id: string;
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

export interface AuditLog {
    id: string;
    actor_user_id: string | null;
    action: string;
    entity_type: string;
    entity_id: string;
    metadata: any; // JSONB
    created_at: string;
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
            bookings: { Row: Booking; Insert: Omit<Booking, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Booking> };
            events: { Row: Event; Insert: Omit<Event, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Event> };
            event_participants: { Row: EventParticipant; Insert: Omit<EventParticipant, 'id' | 'joined_at'>; Update: Partial<EventParticipant> };
            payments: { Row: Payment; Insert: Omit<Payment, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Payment> };
            payouts: { Row: Payout; Insert: Omit<Payout, 'id' | 'created_at'>; Update: Partial<Payout> };
            match_results: { Row: MatchResult; Insert: Omit<MatchResult, 'id' | 'created_at' | 'updated_at'>; Update: Partial<MatchResult> };
            audit_logs: { Row: AuditLog; Insert: Omit<AuditLog, 'id' | 'created_at'>; Update: Partial<AuditLog> };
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
        };
    };
}
