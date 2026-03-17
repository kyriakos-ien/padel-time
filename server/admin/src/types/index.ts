export type UserRole = 'USER' | 'CLUB_OWNER' | 'ADMIN';

export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED';

export type BookingType = 'PRIVATE' | 'PUBLIC_EVENT' | 'MANUAL';

export type PaymentStatus = 'PAID' | 'UNPAID' | 'PARTIAL';

export type CourtType = 'INDOOR' | 'OUTDOOR';

export type SportType = 'PADEL' | 'TENNIS';

export type SlotStatus = 'AVAILABLE' | 'HELD' | 'RESERVED_PUBLIC' | 'BOOKED' | 'BLOCKED';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  created_at: string;
}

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
  phone: string | null;
  email: string | null;
  website: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  logo_url: string | null;
  banner_url: string | null;
  slot_durations: SlotDuration[];
  is_active: boolean;
  // Onboarding invite fields
  setup_completed?: boolean;
  invite_token?: string | null;
  invite_token_expires_at?: string | null;
  invited_email?: string | null;
  invited_at?: string | null;
  invite_accepted_at?: string | null;
  // Owner info (returned for admins)
  owner_email?: string | null;
  // Coordinates (for sending to API on address update)
  latitude?: number;
  longitude?: number;
  created_at: string;
  updated_at: string;
}

export interface GalleryImage {
  id: string;
  club_id: string;
  url: string;
  position: number;
  created_at: string;
}

export interface ClubOpenHours {
  id: string;
  club_id: string;
  weekday: number;
  open_time: string;
  close_time: string;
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
  players_count?: number;
  checked_in_at?: string | null;
  reminder_sent_at?: string | null;
  created_at: string;
  updated_at: string;
  // Extended fields for calendar display
  customer_name?: string;
  customer_phone?: string;
  payment_status?: PaymentStatus;
  booking_source?: 'MANUAL' | 'ONLINE' | 'PENDING';
  notes?: string;
}

export interface CalendarBooking extends Booking {
  customer_name: string;
  booking_source: 'MANUAL' | 'ONLINE' | 'PENDING';
  payment_status?: PaymentStatus;
  event_id?: string;
  players_count: number;
  checked_in_at: string | null;
  reminder_sent_at: string | null;
  series_id?: string;
  filled_count?: number;
  roster_names?: string[];
}

// Booking Players (Roster)
export type BookingPlayerStatus = 'filled' | 'reserved';

export interface BookingPlayer {
  id: string;
  booking_id: string;
  guest_id: string | null;
  seat_number: number;
  status: BookingPlayerStatus;
  reserved_by: string | null;
  guest_name?: string;
  guest_phone?: string;
  reserved_by_name?: string;
}

// Recurring bookings
export type RecurrenceFrequency = 'daily' | 'weekly' | 'biweekly';
export type RecurrenceEndType = 'date' | 'count' | 'never';

export interface RecurrencePattern {
  frequency: RecurrenceFrequency;
  days_of_week?: number[];
  end_type: RecurrenceEndType;
  end_date?: string;
  count?: number;
}

export interface RecurringBookingConflict {
  date: string;
  reason: string;
  existing_booking?: string;
}

export interface RecurringBookingResult {
  status: 'created' | 'conflicts';
  series_id?: string;
  bookings_created?: number;
  conflicts?: RecurringBookingConflict[];
  all_dates?: string[];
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

export interface OperatingHours {
  weekday: number;
  open_time: string;
  close_time: string;
  is_closed: boolean;
}

export interface ClubSettings {
  club: Club;
  operating_hours: OperatingHours[];
  min_advance_hours: number;
  cancellation_hours: number;
}

export interface DashboardStats {
  bookings_today: number;
  bookings_week: number;
  bookings_month: number;
  utilization_today: number;
  most_popular_court: { name: string; count: number } | null;
  peak_time: string | null;
  // Owner-only fields (conditionally returned by API)
  revenue_today?: number;
  revenue_month?: number;
  revenue_change_percent?: number;
  currency?: string;
  online_bookings?: number;
  walkin_bookings?: number;
  upcoming_bookings?: Array<{
    id: string;
    start_at: string;
    end_at: string;
    type: string;
    court_name: string;
    customer_name: string;
  }>;
  // Chart data (owner only)
  daily_breakdown?: Array<{
    date: string;
    revenue: number;
    bookings: number;
  }>;
  weekday_breakdown?: Array<{
    weekday: number;
    revenue: number;
    bookings: number;
  }>;
  hourly_breakdown?: Array<{
    hour: number;
    revenue: number;
    bookings: number;
  }>;
}

export type DashboardPeriod = 'today' | 'week' | 'month' | 'year';

export interface AuthState {
  user: User | null;
  token: string | null;
  club: Club | null;
  isAuthenticated: boolean;
}

// Onboarding types
export interface CreateClubData {
  name: string;
  description: string;
  address: string;
  city: string;
  country: string;
  postal_code: string;
  timezone: string;
  latitude?: number;
  longitude?: number;
  phone: string;
  email: string;
  website?: string;
  facebook_url?: string;
  instagram_url?: string;
  slot_durations?: SlotDuration[];
}

export interface OnboardingHours {
  weekday: number;
  open_time: string;
  close_time: string;
  is_closed: boolean;
}

export interface OnboardingCourt {
  name: string;
  type: CourtType;
  sport: SportType;
}

export type SlotDuration = 60 | 90 | 120;

export interface OnboardingPricing {
  slot_durations: SlotDuration[];
  type: 'fixed' | 'dynamic';
  fixed_price?: number;
  dynamic_rules?: Array<{
    weekday: number;
    start_time: string;
    end_time: string;
    price: number;
  }>;
}

// Staff types
export interface ClubStaff {
  id: string;
  club_id: string;
  user_id: string;
  invited_by_user_id: string | null;
  created_at: string;
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string | null;
  };
}

export interface StaffInvite {
  id: string;
  club_id: string;
  invited_email: string;
  invite_token: string | null;
  invite_token_expires_at: string;
  invited_at: string;
  invited_by_user_id: string;
  accepted_at: string | null;
  accepted_by_user_id: string | null;
  created_at: string;
  invited_by?: {
    id: string;
    first_name: string;
    last_name: string;
  };
}

export interface StaffInviteValidation {
  valid: boolean;
  expired?: boolean;
  club?: {
    id: string;
    name: string;
    city: string;
    country: string;
  };
  invited_email?: string;
}

// Admin types
export interface AdminUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  gender: string | null;
  role: UserRole;
  level: number | null;
  points: number;
  trust_score: number;
  bookings_count: number;
  events_count: number;
  created_at: string;
  updated_at: string;
}

export interface AdminClub {
  id: string;
  name: string;
  city: string;
  country: string;
  is_active: boolean;
  owner_user_id: string;
  owner_name: string;
  owner_email: string | null;
  courts_count: number;
  bookings_count: number;
  created_at: string;
  updated_at: string;
}

export interface PlatformStats {
  users: {
    total: number;
    players: number;
    club_owners: number;
    admins: number;
    new_this_month: number;
  };
  clubs: {
    total: number;
    active: number;
  };
  bookings: {
    total: number;
    confirmed: number;
    pending: number;
    this_month: number;
  };
  revenue: {
    total: number;
    this_month: number;
    currency: string;
  };
}

// Revenue & Payouts types
export type PayoutStatus = 'PENDING' | 'PAID' | 'FAILED';

export interface RevenueStats {
  total_bookings: number;
  total_revenue: number;
  confirmed_bookings: number;
  cancelled_bookings: number;
  scheduled_revenue: number;
  scheduled_bookings: number;
  currency: string;
}

export interface DetailedRevenueStats extends RevenueStats {
  revenue_by_type: {
    online: number;
    manual: number;
  };
  bookings_by_type: {
    online: number;
    manual: number;
  };
  previous_period: {
    total_revenue: number;
    total_bookings: number;
  } | null;
  daily_breakdown: Array<{
    date: string;
    revenue: number;
    bookings: number;
  }>;
  hourly_breakdown: Array<{
    hour: number;
    revenue: number;
    bookings: number;
  }>;
  weekday_breakdown: Array<{
    weekday: number;
    revenue: number;
    bookings: number;
  }>;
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

// Club Players types
export type Gender = 'MALE' | 'FEMALE';

export interface ClubPlayer {
  id: string;
  club_id: string;
  name: string;
  phone: string;
  email: string | null;
  notes: string | null;
  level: number | null;
  gender: Gender | null;
  linked_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaginatedPlayers {
  players: ClubPlayer[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface ImportResult {
  imported: number;
  skipped: number;
  errors: string[];
}

export interface EventParticipant {
  id: string;
  user_id: string | null;
  guest_id: string | null;
  status: string;
  name: string;
  level: number | null;
  gender: string | null;
}

// Player History types
export interface PlayerHistoryBooking {
  id: string;
  type: string;
  court_name: string;
  start_at: string;
  end_at: string;
  status: string;
  players_count: number | null;
  co_players: Array<{ id: string; name: string }>;
}

export interface PlayerHistoryStats {
  total_games: number;
  most_frequent_co_player: { name: string; count: number } | null;
  preferred_court: { name: string; count: number } | null;
  preferred_hour: number | null;
}

export interface PlayerHistoryResult {
  bookings: PlayerHistoryBooking[];
  stats: PlayerHistoryStats;
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

// Google Places types
export interface PlacePrediction {
  place_id: string;
  description: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
}

export interface PlaceDetails {
  address: string;
  city: string;
  postal_code: string;
  country: string;
  latitude: number;
  longitude: number;
  formatted_address: string;
}

export interface EventDetails {
  id: string;
  booking_id: string;
  status: string;
  gender_rule: string;
  match_type: string;
  required_level: number;
  slots_total: number;
  slots_filled: number;
  male_count: number;
  female_count: number;
  participants: EventParticipant[];
}
