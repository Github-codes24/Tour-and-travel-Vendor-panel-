# Vendor API Documentation

Tour & Travel Backend — Vendor Panel Integration Guide

| Item | Value |
| --- | --- |
| API version | v1 |
| Local base URL | `http://localhost:5000/api/v1` |
| Content type | `application/json` (except the Razorpay webhook, which sends the raw body) |
| Authentication | JWT Bearer token in the `Authorization` header |
| Currency | INR (amounts are in rupees in API responses; Razorpay orders/payouts use paise) |

---

## 1. Overview

The vendor API lets a registered vendor manage tours, bookings, payments, payouts, and reviews from a vendor panel. All vendor endpoints are scoped to the signed-in vendor — a vendor can only read and change its own data.

Related APIs that feed the vendor panel:

- **Customer APIs** — customers browse published tours, create bookings, and pay through Razorpay.
- **Admin APIs** — admins review and release vendor payout requests.
- **Webhook** — Razorpay and RazorpayX call this endpoint to confirm payment and payout status.

---

## 2. Authentication

Vendor endpoints need a bearer token obtained from `POST /vendor/auth/login`.

```http
Authorization: Bearer <vendor-token>
```

- Tokens are signed JWTs (`HS256`) with a `role` of `vendor` and are valid for one day by default.
- A request without a token returns `401`. A token for an inactive or non-vendor account returns `403`.

### Response envelope

Every response uses the same shape.

Success:

```json
{ "success": true, "message": "Human readable message.", "data": { } }
```

Error:

```json
{ "success": false, "message": "Why the request failed." }
```

### Common error codes

| Status | Meaning |
| --- | --- |
| `400` | Validation failed or unsupported field in the body. |
| `401` | Missing, invalid, or expired token. |
| `403` | Account is inactive or not a vendor. |
| `404` | Resource not found or not owned by this vendor. |
| `409` | Conflict — duplicate record or an invalid status transition. |
| `503` | A required provider (RazorpayX) is not configured. |

---

## 3. Endpoint summary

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

---

## 4. Vendor account

### 4.1 Register — `POST /vendor/auth/register`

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
| `username` | No | 3–30 chars, letters/numbers/dot/underscore/hyphen. |
| `mobileNumber` | No | Optional phone number. |
| `password` | Yes | 8–128 characters. |

Response `201`:

```json
{
  "success": true,
  "message": "Vendor registered successfully.",
  "data": {
    "id": "65f...",
    "name": "Asha Kumar",
    "email": "asha@example.com",
    "username": "asha.vendor",
    "role": "vendor",
    "status": "active"
  }
}
```

Errors: `400` validation, `409` email or username already exists.

### 4.2 Login — `POST /vendor/auth/login`

Body:

```json
{ "identifier": "asha@example.com", "password": "Example@123" }
```

`identifier` accepts the registered email **or** username.

Response `200`:

```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "token": "<jwt>",
    "tokenType": "Bearer",
    "expiresIn": "1d",
    "vendor": {
      "id": "65f...",
      "name": "Asha Kumar",
      "email": "asha@example.com",
      "username": "asha.vendor",
      "role": "vendor",
      "status": "active"
    }
  }
}
```

Errors: `400` missing fields, `401` invalid credentials, `403` inactive account.

### 4.3 Forgot password — `POST /vendor/auth/forgot-password`

Body:

```json
{ "identifier": "asha@example.com" }
```

Response `200` (does not reveal whether the account exists):

```json
{
  "success": true,
  "message": "If the account exists, password reset instructions will be provided."
}
```

In `NODE_ENV=development` the response also includes `resetToken` and `expiresAt` for testing without email delivery.

### 4.4 Reset password — `POST /vendor/auth/reset-password`

Body:

```json
{ "token": "<reset-token>", "newPassword": "NewExample@123" }
```

Response `200`: `{ "success": true, "message": "Password reset successful. You can now log in." }`

Errors: `400` invalid or expired token.

### 4.5 Profile — `GET /vendor/auth/profile`

Response `200`:

```json
{
  "success": true,
  "message": "Vendor profile fetched successfully.",
  "data": {
    "name": "Asha Kumar",
    "email": "asha@example.com",
    "username": "asha.vendor",
    "mobileNumber": "+919876543210",
    "role": "vendor",
    "status": "active",
    "isActive": true,
    "lastLoginAt": null,
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

### 4.6 Update profile — `PATCH /vendor/profile`

Body (at least one key; only these keys are allowed):

```json
{ "name": "Asha Kumar", "mobileNumber": "+919876543210" }
```

Response `200`: returns the updated profile.

Errors: `400` empty body or unsupported field, `404` vendor not found.

---

## 5. Tours

A tour is the sellable product. New tours start as `draft` and must be set to `published` before customers can see or book them.

Tour object:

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

### 5.1 Create tour — `POST /vendor/tours`

```json
{
  "title": "Mountain Escape",
  "description": "A guided 3-day trip.",
  "destination": "Manali",
  "durationDays": 3,
  "pricePerPerson": 12000,
  "capacity": 8,
  "inclusions": ["Hotel", "Breakfast"]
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

### 5.2 List tours — `GET /vendor/tours`

Query: `page` (≥1, default 1), `limit` (1–100, default 20), `status` (optional filter).

Response `200`:

```json
{
  "success": true,
  "message": "Tours fetched successfully.",
  "data": {
    "items": [ <tour> ],
    "pagination": { "page": 1, "limit": 20, "total": 5, "pages": 1 }
  }
}
```

### 5.3 Get tour — `GET /vendor/tours/:tourId`

Response `200`: `{ "success": true, "message": "Tour fetched successfully.", "data": <tour> }`

### 5.4 Update tour — `PATCH /vendor/tours/:tourId`

Partial update; send any subset of the create fields plus `status`. Use `{ "status": "published" }` to publish.

Response `200`: `{ "success": true, "message": "Tour updated successfully.", "data": <tour> }`

### 5.5 Delete tour — `DELETE /vendor/tours/:tourId`

Response `200`: `{ "success": true, "message": "Tour deleted successfully." }`

---

## 6. Dashboard and bookings

### 6.1 Dashboard — `GET /vendor/dashboard`

```json
{
  "success": true,
  "message": "Vendor dashboard fetched successfully.",
  "data": {
    "tours": { "total": 4 },
    "bookings": { "total": 9, "byStatus": { "inquiry": 3, "confirmed": 4, "completed": 2 }, "sales": 96000 },
    "payouts": { "byStatus": { "requested": 12000, "paid": 24000 } },
    "reviews": { "total": 6, "averageRating": 4.5 },
    "recentBookings": [
      { "customerName": "Asha Kumar", "destination": "Manali", "travelDate": "...", "travelers": 2, "totalAmount": 24000, "status": "confirmed", "createdAt": "..." }
    ]
  }
}
```

### 6.2 Create booking — `POST /vendor/bookings`

Records a booking/inquiry manually (for example, an offline booking).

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
| `tour` | No | Owned tour id. |
| `customerEmail` | No | Valid email if provided. |
| `customerPhone` | No | String, max 32. |
| `travelDate` | No | Valid date. |
| `currency` | No | 3-letter code, default `INR`. |
| `notes` | No | String, max 2000. |

Response `201`:

```json
{
  "success": true,
  "message": "Booking inquiry created successfully.",
  "data": {
    "_id": "65g...",
    "vendor": "65e...",
    "tour": null,
    "customer": null,
    "customerName": "Asha Kumar",
    "customerEmail": "asha@example.com",
    "customerPhone": "+919876543210",
    "destination": "Manali",
    "travelDate": "2027-02-10T00:00:00.000Z",
    "travelers": 2,
    "totalAmount": 24000,
    "currency": "INR",
    "paymentStatus": "unpaid",
    "notes": "Vegetarian meals",
    "status": "inquiry",
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

Errors: `400` validation, `404` `tour` not found.

### 6.3 List bookings — `GET /vendor/bookings`

Query: `page`, `limit`, `status` (`inquiry` / `confirmed` / `cancelled` / `completed`).

Response `200`: `{ "success": true, "message": "Bookings fetched successfully.", "data": { "items": [ <booking> ], "pagination": { ... } } }`

### 6.4 Get booking — `GET /vendor/bookings/:bookingId`

Response `200`: `{ "success": true, "message": "Booking fetched successfully.", "data": <booking> }`

### 6.5 Update booking status — `PATCH /vendor/bookings/:bookingId/status`

Body: `{ "status": "confirmed" }`

Allowed transitions:

- `inquiry` → `confirmed` or `cancelled`
- `confirmed` → `cancelled` or `completed`
- A booking can become `completed` only on/after its `travelDate`.

Errors: `400` invalid status or completion before travel date, `409` invalid transition.

### 6.6 Payments — `GET /vendor/payments`

Lists this vendor's Razorpay payment attempts. Query: `page`, `limit`, `status` (`created` / `authorized` / `captured` / `failed`).

Response `200` (amounts in rupees):

```json
{
  "success": true,
  "message": "Vendor payments fetched successfully.",
  "data": {
    "summary": {
      "byCurrency": {
        "INR": {
          "paid": 24000,
          "pending": 0,
          "failed": 0,
          "byStatus": { "captured": { "count": 1, "amount": 24000 } }
        }
      }
    },
    "items": [
      {
        "id": "65h...",
        "booking": { "_id": "65g...", "customerName": "Asha Kumar", "destination": "Manali", "status": "confirmed", "paymentStatus": "paid", "tour": { "title": "Mountain Escape" } },
        "orderId": "order_xxx",
        "paymentId": "pay_xxx",
        "amount": 24000,
        "currency": "INR",
        "status": "captured",
        "paidAt": "...",
        "createdAt": "..."
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "pages": 1 }
  }
}
```

---

## 7. Payouts

### 7.1 Payout summary — `GET /vendor/payouts/summary?currency=INR`

```json
{
  "success": true,
  "message": "Payout balance fetched successfully.",
  "data": { "currency": "INR", "completedBookingEarnings": 24000, "alreadyRequestedOrPaid": 12000, "available": 12000 }
}
```

- `completedBookingEarnings` — sum of paid, completed customer bookings.
- `alreadyRequestedOrPaid` — sum of payouts in `requested`, `processing`, `paid`.
- `available` — requestable balance (`earnings − already requested/paid`, never below 0).

### 7.2 Request a payout — `POST /vendor/payouts/request`

```json
{ "amount": 24000, "currency": "INR", "note": "February completed trips" }
```

| Field | Required | Rules |
| --- | --- | --- |
| `amount` | Yes | Positive number, ≤ available balance. |
| `currency` | No | Must be `INR`. |
| `note` | No | String ≤ 500 chars. |

Response `201`: `{ "success": true, "message": "Payout request submitted for review.", "data": <payout status "requested"> }`

### 7.3 List payouts — `GET /vendor/payouts`

Response `200`: `{ "success": true, "message": "Payouts fetched successfully.", "data": { "items": [ <payout> ], "pagination": { ... } } }`

Payout status values: `requested`, `processing`, `paid`, `rejected`, `reversed`.

### 7.4 Get payout account — `GET /vendor/payout-account`

Returns masked bank details only.

```json
{
  "success": true,
  "message": "Payout account fetched successfully.",
  "data": { "_id": "65j...", "accountHolderName": "Asha Kumar", "bankLast4": "9012", "ifsc": "HDFC0001234", "createdAt": "...", "updatedAt": "..." }
}
```

If nothing is linked, `message` is `"No payout account linked."` and `data` is `null`.

### 7.5 Link payout account — `POST /vendor/payout-account`

Creates a RazorpayX contact and fund account for the vendor.

```json
{ "accountHolderName": "Asha Kumar", "accountNumber": "123456789012", "ifsc": "HDFC0001234" }
```

| Field | Required | Rules |
| --- | --- | --- |
| `accountHolderName` | Yes | 3–80 chars. |
| `accountNumber` | Yes | 6–24 digits. |
| `ifsc` | Yes | 11-char IFSC (auto-uppercased). |

Response `201`: `{ "success": true, "message": "Payout bank account linked with RazorpayX.", "data": <account> }`

Errors: `400` invalid fields or missing vendor mobile number, `409` account already linked, `503` RazorpayX not configured.

---

## 8. Reviews

### 8.1 List reviews — `GET /vendor/reviews`

```json
{
  "success": true,
  "message": "Reviews fetched successfully.",
  "data": {
    "items": [
      { "_id": "65k...", "tour": { "title": "Mountain Escape" }, "booking": "65g...", "customerName": "Asha Kumar", "rating": 5, "comment": "Great trip.", "response": "", "respondedAt": null, "createdAt": "..." }
    ],
    "averageRating": 4.6,
    "totalReviews": 6,
    "pagination": { "page": 1, "limit": 20, "total": 6, "pages": 1 }
  }
}
```

### 8.2 Respond to a review — `PATCH /vendor/reviews/:reviewId/response`

Body: `{ "response": "Thank you for travelling with us!" }` — string ≤ 2000 chars.

Response `200`: `{ "success": true, "message": "Review response saved successfully.", "data": <review> }`

---

## 9. Customer booking and payment flow

These customer-facing steps create the data that appears in the vendor panel.

1. Customer lists published tours — `GET /tours?page=1&limit=20&destination=Manali`.
2. Customer creates a booking — `POST /bookings` with `{ "tourId": "<tour-id>", "travelDate": "2027-02-10", "travelers": 2, "notes": "Vegetarian meals" }`. The server derives the vendor, destination, and total from the tour price.
3. Customer creates a payment order — `POST /bookings/:bookingId/payment-order`. Response has `keyId`, `orderId`, `amount` (paise), `currency`.
4. Client opens Razorpay Standard Checkout with those values, then posts `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature` to `POST /bookings/:bookingId/payment-verification`.
5. Booking is paid only after the server returns `paymentStatus: "paid"`. The signed webhook is the fallback when the customer closes the page.
6. After the booking is completed, the customer can review once — `POST /bookings/:bookingId/review` with `{ "rating": 5, "comment": "Great trip." }`.

---

## 10. Admin payout review

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/vendor-payouts?page=1&limit=20&status=requested` | List payout requests |
| PATCH | `/admin/vendor-payouts/:payoutId/status` | `{ "status": "processing", "reference": "ref" }` starts the RazorpayX payout, or `{ "status": "rejected", "adminNote": "Reason" }` rejects it |

Only `processing` and `rejected` are accepted. RazorpayX webhooks confirm the final transfer status and UTR; an admin cannot mark a transfer paid manually.

---

## 11. Webhook

`POST /webhooks/razorpay` receives Razorpay and RazorpayX events. The body is verified against the raw payload using `RAZORPAY_WEBHOOK_SECRET`, and duplicate event ids are ignored.

Subscribe to:

- Payments: `payment.captured`, `payment.failed`
- Payouts: `payout.queued`, `payout.initiated`, `payout.processed`, `payout.failed`, `payout.rejected`, `payout.reversed`, `payout.updated`

---

## 12. Configuration

Environment variables used by the vendor and payment flows (set in `.env`):

```text
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxx
RAZORPAY_WEBHOOK_SECRET=xxxxxxxxxxxxxxxx

RAZORPAYX_KEY_ID=
RAZORPAYX_KEY_SECRET=
RAZORPAYX_ACCOUNT_NUMBER=
RAZORPAYX_PAYOUT_MODE=IMPS
```

- Standard Checkout keys collect customer payments. Enable automatic payment capture in the Razorpay Dashboard.
- RazorpayX values are required only for vendor payouts; until they are set, payout account linking and payout initiation return `503`.
- Set the Razorpay webhook URL to `<backend-url>/api/v1/webhooks/razorpay` with the same `RAZORPAY_WEBHOOK_SECRET`.

---

## 13. Notes

- Every vendor request is scoped to the signed-in vendor.
- Amounts in API responses are in the currency's major unit (rupees); Razorpay order and payout creation use the minor unit (paise).
- The vendor booking flow does not send email or SMS notifications. A delivery provider must be configured separately if notifications are required.
