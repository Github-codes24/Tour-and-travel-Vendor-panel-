# All API Testing Guide

Base URL (local): `http://localhost:5000/api/v1`

For JSON requests set `Content-Type: application/json`. For protected routes set `Authorization: Bearer <token>`. Replace `{tourId}`, `{bookingId}`, `{reviewId}`, and `{payoutId}` with IDs returned by earlier requests. These are the routes currently mounted in `src/app.js`.

## 1. Vendor APIs (23)

Vendor auth routes use `/vendor/auth`.

| Method | Path | Auth | Request body / query |
| --- | --- | --- | --- |
| POST | `/vendor/auth/register` | No | `{"name":"Asha Kumar","email":"asha@example.com","username":"asha.vendor","password":"Example@123"}` (`username` optional; password 8–128 chars) |
| POST | `/vendor/auth/login` | No | `{"identifier":"asha@example.com","password":"Example@123"}` |
| POST | `/vendor/auth/forgot-password` | No | `{"identifier":"asha@example.com"}` |
| POST | `/vendor/auth/reset-password` | No | `{"token":"<reset-token>","newPassword":"NewExample@123"}` |
| GET | `/vendor/auth/profile` | Vendor | No body |
| PATCH | `/vendor/profile` | Vendor | `{"name":"Asha Kumar","mobileNumber":"+919876543210"}` (one or both fields) |
| POST | `/vendor/tours` | Vendor | See Tour schema below |
| GET | `/vendor/tours?page=1&limit=20&status=draft` | Vendor | Optional query: `page`, `limit` (1–100), `status` |
| GET | `/vendor/tours/{tourId}` | Vendor | No body |
| PATCH | `/vendor/tours/{tourId}` | Vendor | Any allowed Tour fields; partial update |
| DELETE | `/vendor/tours/{tourId}` | Vendor | No body |
| GET | `/vendor/dashboard` | Vendor | No body |
| POST | `/vendor/bookings` | Vendor | See Vendor booking schema below |
| GET | `/vendor/bookings?page=1&limit=20&status=inquiry` | Vendor | Optional query: `page`, `limit`, `status` |
| GET | `/vendor/bookings/{bookingId}` | Vendor | No body |
| PATCH | `/vendor/bookings/{bookingId}/status` | Vendor | `{"status":"confirmed"}`; allowed: `inquiry`, `confirmed`, `cancelled`, `completed` |
| POST | `/vendor/payouts/request` | Vendor | `{"amount":24000,"currency":"INR","note":"Completed trips"}` (`currency` optional; INR only) |
| GET | `/vendor/payouts/summary?currency=INR` | Vendor | Optional query: `currency` |
| GET | `/vendor/payouts?page=1&limit=20` | Vendor | Optional query: `page`, `limit` |
| GET | `/vendor/reviews?page=1&limit=20` | Vendor | Optional query: `page`, `limit` |
| PATCH | `/vendor/reviews/{reviewId}/response` | Vendor | `{"response":"Thank you for travelling with us!"}` |
| GET | `/vendor/payout-account` | Vendor | No body |
| POST | `/vendor/payout-account` | Vendor | `{"accountHolderName":"Asha Kumar","accountNumber":"123456789012","ifsc":"HDFC0001234"}` |

Tour create body (all listed required except `inclusions` and `status`):

```json
{
  "title": "Mountain Escape",
  "description": "A guided mountain trip.",
  "destination": "Manali",
  "durationDays": 3,
  "pricePerPerson": 12000,
  "capacity": 8,
  "inclusions": ["Hotel", "Breakfast"]
}
```

Allowed tour status: `draft`, `published`, `archived`. Set status to `published` to make it visible to customers.

Vendor-created booking body:

```json
{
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

## 2. Customer and user APIs (13)

User auth routes use `/user/auth`. The OTP currently appears in the backend console as `[DEV ONLY] OTP ...` because no SMS provider is connected.

| Method | Path | Auth | Request body / query |
| --- | --- | --- | --- |
| POST | `/user/auth/send-otp` | No | `{"fullName":"Asha Kumar","mobileNumber":"9876543210"}` |
| POST | `/user/auth/verify-otp` | No | `{"mobileNumber":"9876543210","otp":"123456"}` (use console OTP) |
| POST | `/user/auth/register` | No | `{"fullName":"Asha Kumar","mobileNumber":"9876543210","password":"Example@123","confirmPassword":"Example@123"}` (complete OTP verification first) |
| POST | `/user/auth/login` | No | `{"mobileNumber":"9876543210","password":"Example@123"}`; save the returned user token |
| POST | `/user/auth/forgot-password` | No | `{"identifier":"9876543210"}` |
| POST | `/user/auth/reset-password` | No | `{"token":"<reset-token>","newPassword":"NewExample@123"}` |
| GET | `/tours?page=1&limit=20&destination=Manali` | No | Optional query: `page`, `limit`, `destination` |
| POST | `/bookings` | User | `{"tourId":"<tour-id>","travelDate":"2027-02-10","travelers":2,"notes":"Vegetarian meals"}` |
| GET | `/bookings?page=1&limit=20` | User | Optional query: `page`, `limit` |
| GET | `/bookings/{bookingId}` | User | No body |
| POST | `/bookings/{bookingId}/payment-order` | User | No body; needs Razorpay Standard Checkout test keys |
| POST | `/bookings/{bookingId}/payment-verification` | User | `{"razorpay_order_id":"order_test","razorpay_payment_id":"pay_test","razorpay_signature":"<64-hex-signature>"}`; use real Checkout response values, not placeholders |
| POST | `/bookings/{bookingId}/review` | User | `{"rating":5,"comment":"Great trip."}`; booking must be completed |

The server calculates customer booking amount from the selected published tour. Do not send amount or vendor details in the customer booking request.

## 3. Admin APIs (6)

| Method | Path | Auth | Request body / query |
| --- | --- | --- | --- |
| POST | `/admin/auth/register` | No | `{"name":"Admin Name","email":"admin@example.com","username":"admin01","password":"Example@123"}`; password needs upper/lowercase, number, special character (username optional) |
| POST | `/admin/auth/login` | No | `{"identifier":"admin@example.com","password":"Example@123"}` |
| POST | `/admin/auth/forgot-password` | No | `{"identifier":"admin@example.com"}` (email, 10-digit Indian mobile, or admin ID) |
| POST | `/admin/auth/reset-password` | No | `{"token":"<reset-token>","newPassword":"NewExample@123"}` |
| GET | `/admin/vendor-payouts?page=1&limit=20&status=requested` | Admin | Optional query: `page`, `limit`, `status` (`requested`, `processing`, `paid`, `rejected`, `reversed`) |
| PATCH | `/admin/vendor-payouts/{payoutId}/status` | Admin | `{"status":"rejected","adminNote":"Test rejection"}` or `{"status":"processing","reference":"test-ref"}` |

Admin payout `processing` can initiate an actual RazorpayX payout if live credentials are configured. Use a test setup; the API only accepts `processing` or `rejected`, and webhooks confirm transfer completion.

## 4. System and webhook APIs (3)

| Method | Path | Auth | Request |
| --- | --- | --- | --- |
| GET | `/` (server root, outside `/api/v1`) | No | No body; health response |
| GET | `/` (with base URL `/api/v1`) | No | No body; API route index |
| POST | `/webhooks/razorpay` | Razorpay signature | Send the raw JSON event from Razorpay with `X-Razorpay-Signature` and `x-razorpay-event-id`; generate this through Razorpay test webhooks, not a plain Postman JSON request |

## Suggested test order

1. Register/login a vendor; keep the returned vendor token.
2. Create a tour, then `PATCH /vendor/tours/{tourId}` with `{"status":"published"}`.
3. Register a customer using send OTP → verify OTP → register → login; keep the user token.
4. List public tours, create a customer booking, then check it from the vendor booking API.
5. Test payment order and payment verification with Razorpay test Checkout credentials.
6. Test reviews after the booking is completed. Test payout account/payout routes only with RazorpayX test access configured.

## Postman setup

Create collection variables:

```text
baseUrl = http://localhost:5000/api/v1
vendorToken = <vendor login token>
userToken = <user login token>
adminToken = <admin login token>
tourId = <published tour id>
bookingId = <booking id>
payoutId = <payout id>
```

Use `{{baseUrl}}` before each path above. Set route authorization to Bearer Token with the matching token variable. Routes marked “No” do not need authorization.
