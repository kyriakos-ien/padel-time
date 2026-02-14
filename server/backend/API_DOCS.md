# PadelTime API Documentation

## Base URL

```
Development: http://localhost:3000
Production: https://api.padeltime.com
```

## Authentication

Most endpoints require authentication. Include the JWT token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

---

## Authentication Endpoints

### Send Phone OTP

```http
POST /auth/phone/start
```

**Request Body:**
```json
{
  "phone_number": "+1234567890"
}
```

**Response:**
```json
{
  "success": true,
  "message": "OTP sent successfully"
}
```

---

### Verify Phone OTP

```http
POST /auth/phone/verify
```

**Request Body:**
```json
{
  "phone_number": "+1234567890",
  "code": "123456",
  "first_name": "John",
  "last_name": "Doe",
  "gender": "MALE"
}
```

**Response:**
```json
{
  "success": true,
  "user": {
    "id": "uuid",
    "first_name": "John",
    "last_name": "Doe",
    "phone_number": "+1234567890",
    "gender": "MALE",
    "level": 1,
    "points": 0,
    "role": "USER"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "is_new_user": true
}
```

---

## Discovery Endpoints

### Find Nearby Clubs

```http
GET /clubs/nearby?lat=40.7128&lng=-74.0060&radius_km=20
```

**Query Parameters:**
- `lat` (required): Latitude
- `lng` (required): Longitude
- `radius_km` (optional): Search radius in kilometers (default: 20)

**Response:**
```json
{
  "success": true,
  "clubs": [
    {
      "id": "uuid",
      "name": "Padel Club NYC",
      "address": "123 Main St",
      "city": "New York",
      "country": "USA",
      "distance_meters": 1234.56
    }
  ]
}
```

---

### Get Club Details

```http
GET /clubs/:id
```

**Response:**
```json
{
  "success": true,
  "club": {
    "id": "uuid",
    "name": "Padel Club NYC",
    "address": "123 Main St",
    "city": "New York",
    "country": "USA",
    "timezone": "America/New_York",
    "is_active": true
  }
}
```

---

### Get Club Courts

```http
GET /clubs/:id/courts
```

**Response:**
```json
{
  "success": true,
  "courts": [
    {
      "id": "uuid",
      "club_id": "uuid",
      "name": "Court 1",
      "type": "INDOOR",
      "is_active": true
    }
  ]
}
```

---

### Get Court Slots

```http
GET /courts/:id/slots?from=2024-01-15T00:00:00Z&to=2024-01-16T00:00:00Z
```

**Query Parameters:**
- `from` (required): Start datetime (ISO 8601)
- `to` (required): End datetime (ISO 8601)

**Response:**
```json
{
  "success": true,
  "slots": [
    {
      "id": "uuid",
      "court_id": "uuid",
      "start_at": "2024-01-15T10:00:00Z",
      "end_at": "2024-01-15T11:30:00Z",
      "status": "AVAILABLE"
    }
  ]
}
```

---

## Booking Endpoints (Authenticated)

### Create Private Booking

```http
POST /bookings/private
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "slot_id": "uuid"
}
```

**Response:**
```json
{
  "success": true,
  "booking": {
    "id": "uuid",
    "type": "PRIVATE",
    "user_id": "uuid",
    "club_id": "uuid",
    "court_id": "uuid",
    "slot_id": "uuid",
    "start_at": "2024-01-15T10:00:00Z",
    "end_at": "2024-01-15T11:30:00Z",
    "status": "PENDING_PAYMENT",
    "price_total": 4000,
    "currency": "EUR"
  },
  "payment_intent": {
    "id": "pi_xxx",
    "client_secret": "pi_xxx_secret_xxx",
    "amount": 4000,
    "currency": "eur",
    "status": "requires_payment_method"
  }
}
```

---

### Cancel Booking

```http
POST /bookings/:id/cancel
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "refund_issued": true,
  "refund_amount": 4000
}
```

---

### Get User Bookings

```http
GET /bookings
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "bookings": [
    {
      "id": "uuid",
      "type": "PRIVATE",
      "status": "CONFIRMED",
      "start_at": "2024-01-15T10:00:00Z",
      "end_at": "2024-01-15T11:30:00Z",
      "price_total": 4000,
      "currency": "EUR",
      "clubs": {
        "name": "Padel Club NYC"
      },
      "courts": {
        "name": "Court 1"
      }
    }
  ]
}
```

---

## Event Endpoints (Authenticated)

### Create Public Game

```http
POST /events
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "slot_id": "uuid",
  "gender_rule": "MIXED",
  "partner_user_id": "uuid"  // optional
}
```

**Response:**
```json
{
  "success": true,
  "event": {
    "id": "uuid",
    "creator_user_id": "uuid",
    "gender_rule": "MIXED",
    "required_level": 5,
    "join_deadline_at": "2024-01-14T10:00:00Z",
    "slots_total": 4,
    "slots_filled": 2,
    "male_count": 1,
    "female_count": 1,
    "status": "OPEN"
  },
  "booking": { /* booking object */ },
  "payment_intent": { /* Stripe PaymentIntent */ }
}
```

---

### Join Public Game

```http
POST /events/:id/join
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "participant": {
    "id": "uuid",
    "event_id": "uuid",
    "user_id": "uuid",
    "status": "ACTIVE",
    "joined_at": "2024-01-10T12:00:00Z"
  },
  "payment_intent": { /* Stripe PaymentIntent */ }
}
```

---

### Cancel Participation

```http
POST /events/:id/cancel-participation
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "refund_issued": true,
  "refund_amount": 1000
}
```

---

### Creator Cancel (Transfer Ownership)

```http
POST /events/:id/creator-cancel
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "new_creator_id": "uuid",
  "refund_issued": true
}
```

---

### List Available Events

```http
GET /events
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "events": [
    {
      "id": "uuid",
      "creator_user_id": "uuid",
      "gender_rule": "SAME_GENDER",
      "required_level": 5,
      "slots_filled": 2,
      "status": "OPEN",
      "join_deadline_at": "2024-01-14T10:00:00Z",
      "clubs": {
        "name": "Padel Club NYC",
        "city": "New York"
      },
      "courts": {
        "name": "Court 1"
      }
    }
  ]
}
```

---

## Webhook Endpoints

### Stripe Webhook

```http
POST /webhooks/stripe
Stripe-Signature: <signature>
```

**Handled Events:**
- `payment_intent.succeeded`
- `payment_intent.payment_failed`
- `charge.refunded`

---

## Error Responses

All errors follow this format:

```json
{
  "error": {
    "message": "Error description",
    "statusCode": 400
  }
}
```

**Common Status Codes:**
- `400` - Bad Request (validation error)
- `401` - Unauthorized (missing or invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `409` - Conflict (e.g., slot already booked)
- `500` - Internal Server Error

---

## Enums

### Gender
- `MALE`
- `FEMALE`

### Gender Rule
- `SAME_GENDER` - All 4 players same gender
- `MIXED` - Exactly 2 men + 2 women

### Court Type
- `INDOOR`
- `OUTDOOR`

### Booking Status
- `PENDING_PAYMENT`
- `CONFIRMED`
- `CANCELLED`
- `EXPIRED`
- `REFUNDED`

### Event Status
- `OPEN` - Accepting participants
- `FULL` - All 4 slots filled (pending confirmation)
- `CONFIRMED` - Payment confirmed, game scheduled
- `EXPIRED` - Deadline passed, unfilled
- `CANCELLED` - Manually cancelled

### Slot Status
- `AVAILABLE` - Can be booked
- `HELD` - Temporarily reserved (10 min payment window)
- `RESERVED_PUBLIC` - Reserved for public event
- `BOOKED` - Confirmed booking
- `BLOCKED` - Blocked by club owner

---

## Business Rules

### Cancellation Policy
- **≥ 24 hours before start**: Full refund issued
- **< 24 hours before start**: No refund, but slot reopens

### Public Game Rules
1. Skill level must exactly match event requirement
2. Gender rules enforced:
   - SAME_GENDER: All participants same gender as creator
   - MIXED: Maximum 2 of each gender
3. Join deadline: 24 hours before game start
4. Unfilled events auto-expire with full refunds to all participants

### Slot Duration
- Fixed 90-minute slots
- Generated based on club open hours

### Payment Hold
- 10-minute hold on slot during payment
- Auto-release if payment not completed

---

## Rate Limits

(To be implemented)

---

## Support

For API support, contact: support@padeltime.com
