# Vendor API

Base URL: `http://localhost:5000/api/v1` for local development. Set `API_BASE_URL` to the deployed backend URL when connecting the hosted vendor panel.

All vendor-only endpoints require `Authorization: Bearer <vendor-token>`. Obtain the token from `POST /vendor/auth/login`. Customer booking/review endpoints require a customer token from the user login API. Admin payout review endpoints require an admin token.

Every response follows the same envelope:

```json
{ "success": true, "message": "Human readable message.", "data": { } }
```

Errors return `{ "success": false, "message": "Why it failed." }` with a 4xx/5xx status code.

## Endpoint index (24 vendor endpoints)

| # | Method | Path | Auth |
| --- | --- | --- | --- |
| 1 | POST | `/vendor/auth/register` | No |
| 2 | POST | `/vendor/auth/login` | No |
| 3 | POST | `/vendor/auth/forgot-password` | No |
| 4 | POST | `/vendor/auth/reset-password` | No |
| 5 | GET | `/vendor/auth/profile` | Vendor |
| 6 | PATCH | `/vendor/profile` | Vendor |
| 7 | POST | `/vendor/tours` | Vendor |
| 8 | GET | `/vendor/tours` | Vendor |
| 9 | GET | `/vendor/tours/:tourId` | Vendor |
| 10 | PATCH | `/vendor/tours/:tourId` | Vendor |
| 11 | DELETE | `/vendor/tours/:tourId` | Vendor |
| 12 | GET | `/vendor/dashboard` | Vendor |
| 13 | POST | `/vendor/bookings` | Vendor |
| 14 | GET | `/vendor/bookings` | Vendor |
| 15 | GET | `/vendor/bookings/:bookingId` | Vendor |
| 16 | PATCH | `/vendor/bookings/:bookingId/status` | Vendor |
| 17 | GET | `/vendor/payments` | Vendor |
| 18 | GET | `/vendor/payouts/summary` | Vendor |
| 19 | POST | `/vendor/payouts/request` | Vendor |
| 20 | GET | `/vendor/payouts` | Vendor |
| 21 | GET | `/vendor/payout-account` | Vendor |
| 22 | POST | `/vendor/payout-account` | Vendor |
| 23 | GET | `/vendor/reviews` | Vendor |
| 24 | PATCH | `/vendor/reviews/:reviewId/response` | Vendor |

## 1. Vendor account

### 1.1 POST `/vendor/auth/register`

Auth: none.

Body:

```json
{
  "name": "Asha Kumar",
  "email": "asha@example.com",
  "username": "asha.vendor",
  "mobileNumber": "+919876543210",
  "password": "Example@123"
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `name` | Yes | Non-empty string. |
| `email` | Yes | Valid email, stored lowercase. |
| `username` | No | 3–30 chars, only letters, numbers, dot, underscore, hyphen. |
| `mobileNumber` | No | Optional; stored as-is. |
| `password` | Yes | 8–128 characters. |

Response `201`:

```json
{
  "success": true,
  "message": "Vendor registered successfully.",
  "data": { "id": "65f...", "name": "Asha Kumar", "email": "asha@example.com", "username": "asha.vendor", "role": "vendor", "status": "active" }
}
```

Errors: `400` validation, `409` email or username already exists.

### 1.2 POST `/vendor/auth/login`

Auth: none.

Body: `{ "identifier": "asha@example.com", "password": "Example@123" }` — `identifier` accepts email **or** username.

Response `200`:

```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "token": "<jwt>",
    "tokenType": "Bearer",
    "expiresIn": "1d",
    "vendor": { "id": "65f...", "name": "Asha Kumar", "email": "asha@example.com", "username": "asha.vendor", "role": "vendor", "status": "active" }
  }
}
```

Save `data.token` and send it as `Authorization: Bearer <token>` on all other vendor calls.

Errors: `400` missing fields, `401` invalid credentials, `403` vendor inactive.

### 1.3 POST `/vendor/auth/forgot-password`

Auth: none.

Body: `{ "identifier": "asha@example.com" }`

Response `200` (never reveals whether the account exists):

```json
{ "success": true, "message": "If the account exists, password reset instructions will be provided." }
```

In `NODE_ENV=development` the response also includes `resetToken` and `expiresAt` so the flow can be tested without email delivery.

Errors: `400` missing identifier.

### 1.4 POST `/vendor/auth/reset-password`

Auth: none.

Body: `{ "token": "<reset-token>", "newPassword": "NewExample@123" }` — password 8–128 chars.

Response `200`: `{ "success": true, "message": "Password reset successful. You can now log in." }`

Errors: `400` invalid or expired token.

### 1.5 GET `/vendor/auth/profile`

Auth: vendor.

Response `200`:

```json
{
  "success": true,
  "message": "Vendor profile fetched successfully.",
  "data": { "name": "Asha Kumar", "email": "asha@example.com", "username": "asha.vendor", "mobileNumber": "+919876543210", "role": "vendor", "status": "active", "isActive": true, "lastLoginAt": null, "createdAt": "...", "updatedAt": "..." }
}
```

Errors: `401` missing/invalid token, `403` vendor access only or inactive.

### 1.6 PATCH `/vendor/profile`

Auth: vendor.

Body (at least one key, only these keys allowed):

```json
{ "name": "Asha Kumar", "mobileNumber": "+919876543210" }
```

`name` max 120 chars; `mobileNumber` must match `+?[0-9\s()-]{7,20}`.

Response `200`:

```json
{ "success": true, "message": "Vendor profile updated successfully.", "data": { "name": "Asha Kumar", "email": "asha@example.com", "username": "asha.vendor", "mobileNumber": "+919876543210", "role": "vendor", "status": "active", "createdAt": "...", "updatedAt": "..." } }
```

Errors: `400` empty body / unsupported field, `404` vendor not found.

## 2. Tours

All tour endpoints require vendor auth. Tours are always scoped to the signed-in vendor.

Tour object shape:

```json
{
  "_id": "65f...",
  "vendor": "65e...",
  "title": "Mountain Escape",
  "description": "A guided mountain trip.",
  "destination": "Manali",
  "durationDays": 3,
  "pricePerPerson": 12000,
  "capacity": 8,
  "inclusions": ["Hotel", "Breakfast"],
  "status": "draft",
  "createdAt": "...",
  "updatedAt": "..."
}
```

### 2.1 POST `/vendor/tours`

Body:

```json
{
  "title": "Mountain Escape",
  "description": "A guided 3-day trip.",
  "destination": "Manali",
  "durationDays": 3,
  "pricePerPerson": 12000,
  "capacity": 8,
  "inclusions": ["Hotel", "Breakfast"],
  "status": "draft"
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `title` | Yes | Non-empty string, max 120. |
| `description` | Yes | Non-empty string, max 5000. |
| `destination` | Yes | Non-empty string, max 160. |
| `durationDays` | Yes | Integer 1–365. |
| `pricePerPerson` | Yes | Number ≥ 0. |
| `capacity` | Yes | Integer ≥ 1. |
| `inclusions` | No | Array of strings. |
| `status` | No | `draft` (default), `published`, `archived`. |

Response `201`: `{ "success": true, "message": "Tour created successfully.", "data": <tour> }`

Errors: `400` validation or unsupported field.

### 2.2 GET `/vendor/tours`

Query: `page` (≥1, default 1), `limit` (1–100, default 20), `status` (optional: `draft` / `published` / `archived`).

Response `200`:

```json
{
  "success": true,
  "message": "Tours fetched successfully.",
  "data": { "items": [ <tour> ], "pagination": { "page": 1, "limit": 20, "total": 5, "pages": 1 } }
}
```

Errors: `400` invalid page/limit.

### 2.3 GET `/vendor/tours/:tourId`

Response `200`: `{ "success": true, "message": "Tour fetched successfully.", "data": <tour> }`

Errors: `404` tour not found or not owned by this vendor.

### 2.4 PATCH `/vendor/tours/:tourId`

Partial update; send any subset of the create fields plus `status`. Use `{ "status": "published" }` to make a tour visible to customers.

Response `200`: `{ "success": true, "message": "Tour updated successfully.", "data": <tour> }`

Errors: `400` validation, `404` not found.

### 2.5 DELETE `/vendor/tours/:tourId`

Response `200`: `{ "success": true, "message": "Tour deleted successfully." }`

Errors: `404` not found.

## 3. Vendor dashboard and bookings

All require vendor auth.

### 3.1 GET `/vendor/dashboard`

Response `200`:

```json
{
  "success": true,
  "message": "Vendor dashboard fetched successfully.",
  "data": {
    "tours": { "total": 4 },
    "bookings": { "total": 9, "byStatus": { "inquiry": 3, "confirmed": 4, "completed": 2 }, "sales": 96000 },
    "payouts": { "byStatus": { "requested": 12000, "paid": 24000 } },
    "reviews": { "total": 6, "averageRating": 4.5 },
    "recentBookings": [ { "customerName": "Asha Kumar", "destination": "Manali", "travelDate": "...", "travelers": 2, "totalAmount": 24000, "status": "confirmed", "createdAt": "..." } ]
  }
}
```

### 3.2 POST `/vendor/bookings`

Records a vendor-entered booking/inquiry manually.

Body:

```json
{
  "tour": "65f...",
  "customerName": "Asha Kumar",
  "customerEmail": "asha@example.com",
  "customerPhone": "+919876543210",
  "destination": "Manali",
  "travelDate": "2027-02-10",
  "travelers": 2,
  "totalAmount": 24000,
  "currency": "INR",
  "notes": "Vegetarian meals"
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `customerName` | Yes | Non-empty string, max 120. |
| `destination` | Yes | Non-empty string, max 160. |
| `travelers` | Yes | Integer ≥ 1. |
| `totalAmount` | Yes | Number ≥ 0. |
| `tour` | No | An owned tour id; if given it must belong to this vendor. |
| `customerEmail` | No | Valid email if provided. |
| `customerPhone` | No | String, max 32. |
| `travelDate` | No | Valid date (stored as `null` if omitted). |
| `currency` | No | 3-letter code, default `INR`. |
| `notes` | No | String, max 2000. |

Response `201`:

```json
{
  "success": true,
  "message": "Booking inquiry created successfully.",
  "data": {
    "_id": "65g...", "vendor": "65e...", "tour": null, "customer": null,
    "customerName": "Asha Kumar", "customerEmail": "asha@example.com", "customerPhone": "+919876543210",
    "destination": "Manali", "travelDate": "2027-02-10T00:00:00.000Z", "travelers": 2,
    "totalAmount": 24000, "currency": "INR", "paymentStatus": "unpaid", "notes": "Vegetarian meals",
    "status": "inquiry", "createdAt": "...", "updatedAt": "..."
  }
}
```

Errors: `400` validation / unsupported field, `404` `tour` not found.

### 3.3 GET `/vendor/bookings`

Query: `page` (≥1, default 1), `limit` (1–100, default 20), `status` (`inquiry` / `confirmed` / `cancelled` / `completed`).

Response `200`:

```json
{
  "success": true,
  "message": "Bookings fetched successfully.",
  "data": { "items": [ <booking with populated tour { title, destination }> ], "pagination": { "page": 1, "limit": 20, "total": 9, "pages": 1 } }
}
```

Errors: `400` invalid page/limit/status.

### 3.4 GET `/vendor/bookings/:bookingId`

Response `200`: `{ "success": true, "message": "Booking fetched successfully.", "data": <booking> }`

Errors: `404` not found or not owned.

### 3.5 PATCH `/vendor/bookings/:bookingId/status`

Body: `{ "status": "confirmed" }`

Allowed transitions:

- `inquiry` → `confirmed` or `cancelled`
- `confirmed` → `cancelled` or `completed`
- A booking can become `completed` only on/after its `travelDate`.

Response `200`: `{ "success": true, "message": "Booking status updated successfully.", "data": <booking> }`

Errors: `400` invalid status or completion before travel date, `409` invalid transition, `404` not found.

### 3.6 GET `/vendor/payments`

Lists this vendor's Razorpay payment attempts. Query: `page`, `limit`, `status` (`created` / `authorized` / `captured` / `failed`).

Response `200` (amounts are in the currency's major unit, e.g. rupees):

```json
{
  "success": true,
  "message": "Vendor payments fetched successfully.",
  "data": {
    "summary": {
      "byCurrency": {
        "INR": {
          "paid": 24000, "pending": 0, "failed": 0,
          "byStatus": { "captured": { "count": 1, "amount": 24000 } }
        }
      }
    },
    "items": [
      {
        "id": "65h...",
        "booking": { "_id": "65g...", "customerName": "Asha Kumar", "destination": "Manali", "travelDate": "...", "travelers": 2, "totalAmount": 24000, "currency": "INR", "status": "confirmed", "paymentStatus": "paid", "tour": { "title": "Mountain Escape" } },
        "orderId": "order_xxx", "paymentId": "pay_xxx", "amount": 24000, "currency": "INR", "status": "captured", "paidAt": "...", "createdAt": "..."
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "pages": 1 }
  }
}
```

Errors: `400` invalid page/limit/status.

## 4. Payouts and reviews

All require vendor auth.

### 4.1 GET `/vendor/payouts/summary?currency=INR`

Query: `currency` — 3-letter code, default `INR`.

Response `200`:

```json
{
  "success": true,
  "message": "Payout balance fetched successfully.",
  "data": { "currency": "INR", "completedBookingEarnings": 24000, "alreadyRequestedOrPaid": 12000, "available": 12000 }
}
```

- `completedBookingEarnings` = sum of paid, completed customer bookings.
- `alreadyRequestedOrPaid` = sum of payouts in `requested`, `processing`, `paid`.
- `available` = `completedBookingEarnings − alreadyRequestedOrPaid` (never below 0).

Errors: `400` invalid currency code.

### 4.2 POST `/vendor/payouts/request`

Body:

```json
{ "amount": 24000, "currency": "INR", "note": "February completed trips" }
```

| Field | Required | Rules |
| --- | --- | --- |
| `amount` | Yes | Positive number, must be ≤ available balance. |
| `currency` | No | Must be `INR` (only INR supported). |
| `note` | No | String ≤ 500 chars. |

Response `201`: `{ "success": true, "message": "Payout request submitted for review.", "data": <payout with status "requested"> }`

Errors: `400` amount invalid, currency not INR, or amount exceeds available balance, unsupported field.

### 4.3 GET `/vendor/payouts`

Query: `page`, `limit`.

Response `200`:

```json
{
  "success": true,
  "message": "Payouts fetched successfully.",
  "data": { "items": [ { "_id": "65i...", "amount": 24000, "currency": "INR", "note": "...", "status": "requested", "reference": "", "adminNote": "", "razorpayPayoutId": "", "paidAt": null, "createdAt": "...", "updatedAt": "..." } ], "pagination": { "page": 1, "limit": 20, "total": 1, "pages": 1 } }
}
```

Payout status values: `requested`, `processing`, `paid`, `rejected`, `reversed`.

### 4.4 GET `/vendor/payout-account`

Response `200` (masked details only — full account number is never returned):

```json
{
  "success": true,
  "message": "Payout account fetched successfully.",
  "data": { "_id": "65j...", "accountHolderName": "Asha Kumar", "bankLast4": "9012", "ifsc": "HDFC0001234", "createdAt": "...", "updatedAt": "..." }
}
```

If nothing is linked, `message` is `"No payout account linked."` and `data` is `null`.

### 4.5 POST `/vendor/payout-account`

Creates a RazorpayX contact + fund account and links it to the vendor.

Body:

```json
{ "accountHolderName": "Asha Kumar", "accountNumber": "123456789012", "ifsc": "HDFC0001234" }
```

| Field | Required | Rules |
| --- | --- | --- |
| `accountHolderName` | Yes | 3–80 chars. |
| `accountNumber` | Yes | 6–24 digits. |
| `ifsc` | Yes | 11 chars: 4 letters, `0`, 6 alphanumerics (auto-uppercased). |

Response `201`: `{ "success": true, "message": "Payout bank account linked with RazorpayX.", "data": <account> }`

Errors: `400` invalid fields or vendor mobile number missing, `409` a payout account is already linked, `503` RazorpayX is not configured.

### 4.6 GET `/vendor/reviews`

Query: `page`, `limit`.

Response `200`:

```json
{
  "success": true,
  "message": "Reviews fetched successfully.",
  "data": {
    "items": [ { "_id": "65k...", "tour": { "title": "Mountain Escape" }, "booking": "65g...", "customerName": "Asha Kumar", "rating": 5, "comment": "Great trip.", "response": "", "respondedAt": null, "createdAt": "..." } ],
    "averageRating": 4.6,
    "totalReviews": 6,
    "pagination": { "page": 1, "limit": 20, "total": 6, "pages": 1 }
  }
}
```

### 4.7 PATCH `/vendor/reviews/:reviewId/response`

Body: `{ "response": "Thank you for travelling with us!" }` — string ≤ 2000 chars.

Response `200`: `{ "success": true, "message": "Review response saved successfully.", "data": <review> }`

Errors: `400` missing/oversized response or extra fields, `404` not found or not owned.

## 5. Customer discovery and booking

These endpoints produce the tours, bookings, payments, and reviews that appear in the vendor panel.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/tours?page=1&limit=20&destination=Manali` | No | Public list of published tours |
| POST | `/bookings` | User | Customer submits a booking inquiry for a published tour |
| GET | `/bookings?page=1&limit=20` | User | Customer lists their bookings |
| GET | `/bookings/:bookingId` | User | Customer reads their own booking |
| POST | `/bookings/:bookingId/payment-order` | User | Create/reuse a Razorpay order for the server-calculated total |
| POST | `/bookings/:bookingId/payment-verification` | User | Verify Razorpay checkout response |
| POST | `/bookings/:bookingId/review` | User | Customer reviews a completed booking once |

Customer booking body: `{ "tourId": "<tour-id>", "travelDate": "2027-02-10", "travelers": 2, "notes": "Vegetarian meals" }`

The server derives the vendor, destination, and total from the published tour price; the customer cannot supply those values. Review body: `{ "rating": 5, "comment": "Great trip." }`.

Payment flow:

1. `POST /bookings/:bookingId/payment-order` returns `keyId`, `orderId`, `amount` (paise), and `currency`.
2. Open Razorpay Standard Checkout with those server-returned values. Never compute or send the amount from the client.
3. On success, send `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature` to `POST /bookings/:bookingId/payment-verification`.
4. Treat the booking as paid only after the server returns `paymentStatus: "paid"`. The signed webhook is the fallback if the customer closes the page.

## 6. Admin payout review

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/admin/vendor-payouts?page=1&limit=20&status=requested` | Admin | List payout requests (`requested`, `processing`, `paid`, `rejected`, `reversed`) |
| PATCH | `/admin/vendor-payouts/:payoutId/status` | Admin | `{ "status": "processing", "reference": "ref" }` initiates the RazorpayX payout, or `{ "status": "rejected", "adminNote": "Reason" }` rejects it |

Only `processing` (starts the transfer) and `rejected` are accepted. RazorpayX webhooks confirm the final transfer status and UTR; admins cannot mark a transfer paid by hand.

## 7. Razorpay configuration

Copy `.env.example` to `.env` and set the values there. The test keys are already configured in `.env`:

```text
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxx
RAZORPAY_WEBHOOK_SECRET=xxxxxxxxxxxxxxxx
```

Use Razorpay Standard Checkout test keys for customer collections and enable automatic payment capture in the Razorpay Dashboard. Configure a Razorpay webhook URL at `/api/v1/webhooks/razorpay` with the same `RAZORPAY_WEBHOOK_SECRET` and subscribe to `payment.captured`, `payment.failed`, and the RazorpayX payout events (`payout.queued`, `payout.initiated`, `payout.processed`, `payout.failed`, `payout.rejected`, `payout.reversed`, `payout.updated`). The webhook handler verifies the signature against the raw request body and deduplicates provider event IDs.

RazorpayX settings are optional for collections. Vendor payout account linking and payout initiation remain unavailable until RazorpayX is activated and `RAZORPAYX_KEY_ID`, `RAZORPAYX_KEY_SECRET`, and the RazorpayX account number are configured. The vendor's bank account number is sent directly from this backend to RazorpayX and only the last four digits and provider IDs are retained locally.

## 8. Operational notes

- Each vendor's tour, booking, payout, and review access is scoped to that vendor by the vendor auth middleware.
- Booking inquiries and payout requests are stored in MongoDB. Razorpay captures customer payments; RazorpayX initiates vendor payouts. The business account must have sufficient RazorpayX balance, and provider webhooks confirm final payout state.
- Payment amounts in vendor responses are in the currency's major unit (rupees); Razorpay order/payout creation uses the minor unit (paise).
- The vendor booking flow does not send email/SMS notifications. Configure a delivery provider separately if the portal needs notifications.
