// API Response Types - matching backend schema

// Enums
export type UserRole = 'USER' | 'CLUB_OWNER' | 'ADMIN';
export type Gender = 'MALE' | 'FEMALE';
export type CourtType = 'INDOOR' | 'OUTDOOR';
export type SportType = 'PADEL' | 'TENNIS';
export type SlotStatus = 'AVAILABLE' | 'HELD' | 'RESERVED_PUBLIC' | 'BOOKED' | 'BLOCKED';
export type BookingType = 'PRIVATE' | 'PUBLIC_EVENT' | 'MANUAL';
export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED';
export type EventStatus = 'OPEN' | 'FULL' | 'CONFIRMED' | 'EXPIRED' | 'CANCELLED';
export type GenderRule = 'MIXED' | 'SAME_GENDER';
export type MatchType = 'COMPETITIVE' | 'FRIENDLY';
export type ParticipantTeam = 'TEAM1' | 'TEAM2';
export type PaymentStatus = 'REQUIRES_ACTION' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
export type ParticipantStatus = 'ACTIVE' | 'CANCELLED' | 'NO_SHOW';

// User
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

// Club
export interface Club {
    id: string;
    owner_user_id: string;
    name: string;
    address: string;
    city: string;
    country: string;
    timezone: string;
    slot_durations?: number[]; // [60, 90, 120]
    is_active: boolean;
    created_at: string;
    updated_at: string;
    distance_km?: number; // Added by discovery service
    lat?: number; // Latitude (from GeoJSON location)
    lng?: number; // Longitude (from GeoJSON location)
}

// Court
export interface Court {
    id: string;
    club_id: string;
    name: string;
    type: CourtType;
    sport: SportType;
    is_active: boolean;
    created_at: string;
    updated_at: string;
    // Expanded relations
    club?: Club;
}

// Court Slot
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
    price_total?: number; // Added by pricing service
    currency?: string;
}

// Booking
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
    // Expanded relations
    club?: Club;
    court?: Court;
    slot?: CourtSlot;
}

// Event (Public Game)
export interface GameEvent {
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
    // Expanded relations
    club?: Club;
    court?: Court;
    slot?: CourtSlot;
    participants?: EventParticipant[];
    creator?: User;
}

// Event Participant
export interface EventParticipant {
    id: string;
    event_id: string;
    user_id: string;
    team: ParticipantTeam | null;
    status: ParticipantStatus;
    payment_id: string | null;
    joined_at: string;
    cancelled_at: string | null;
    user?: User;
}

// Club Open Hours
export interface ClubOpenHours {
    id: string;
    club_id: string;
    weekday: number;
    open_time: string;
    close_time: string;
}

// Pricing Rule
export interface PricingRule {
    id: string;
    club_id: string;
    court_id: string | null;
    weekday: number | null;
    start_time: string;
    end_time: string;
    price_total: number;
    currency: string;
}

// Payment
export interface Payment {
    id: string;
    user_id: string;
    booking_id: string | null;
    event_id: string | null;
    amount: number;
    currency: string;
    status: PaymentStatus;
    stripe_payment_intent_id: string;
    created_at: string;
}

// API Response wrappers
export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: {
        message: string;
        statusCode: number;
    };
}

export interface PaginatedResponse<T> {
    data: T[];
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
}

// Club Availability (dynamic slot computation)
export interface CourtAvailabilityInfo {
    court_id: string;
    court_name: string;
    court_type: string;
    available: boolean;
    price_total: number | null;
    currency: string | null;
}

export interface AvailabilitySlot {
    start_at: string;
    end_at: string;
    time_label: string;
    is_available: boolean;
    available_courts: number;
    total_courts: number;
    min_price: number | null;
    max_price: number | null;
    currency: string | null;
    courts: CourtAvailabilityInfo[];
}

export interface ClubAvailabilityResponse {
    club_id: string;
    date: string;
    duration: number;
    slot_durations: number[];
    courts: Array<{ id: string; name: string; type: string }>;
    slots: AvailabilitySlot[];
}
