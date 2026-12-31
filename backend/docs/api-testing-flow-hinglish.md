# Complete Step-by-Step API Testing Flow

## Shuru karne se pehle

**Base URL:** `http://localhost:5000/api/v1`  
Har JSON request par header: `Content-Type: application/json`  
Jahan auth likha hai, wahan header bhejein: `Authorization: Bearer <TOKEN>`.

Postman mein collection variables bana lein:

```text
baseUrl       = http://localhost:5000/api/v1
vendorToken   = <vendor login response ka token>
userToken     = <user login response ka token>
adminToken    = <admin login response ka token>
tourId        = <created tour ka ID>
bookingId     = <created booking ka ID>
reviewId      = <review ka ID>
payoutId      = <payout ka ID>
```

Login response mein token field ka actual naam response se check karke Postman variable mein copy karein. `{tourId}` jaise path values ko returned IDs se replace karein.

---

## 🔹 STEP 1: Vendor Account Register Karein

**Method:** POST  
**URL:** `{{baseUrl}}/vendor/auth/register`  
**Headers:** `Content-Type: application/json`

**Request JSON Body:**

```json
{
  "name": "Asha Kumar",
  "email": "asha.vendor@example.com",
  "username": "asha.vendor",
  "password": "Example@123"
}
```

`username` optional hai. Password 8–128 characters ka hona chahiye. Register ke baad login karein.

## 🔹 STEP 2: Vendor Login Karke Token Lein

**Method:** POST  
**URL:** `{{baseUrl}}/vendor/auth/login`  
**Headers:** `Content-Type: application/json`

```json
{
  "identifier": "asha.vendor@example.com",
  "password": "Example@123"
}
```

Response se token copy karke `vendorToken` variable mein rakhein. Vendor token ke saath `GET /vendor/auth/profile` aur `PATCH /vendor/profile` test karein.

Profile update request:

**Method:** PATCH  
**URL:** `{{baseUrl}}/vendor/profile`  
**Auth:** Bearer `{{vendorToken}}`

```json
{
  "name": "Asha Kumar",
  "mobileNumber": "+919876543210"
}
```

Forgot/reset password APIs:

- `POST {{baseUrl}}/vendor/auth/forgot-password` body: `{"identifier":"asha.vendor@example.com"}`
- `POST {{baseUrl}}/vendor/auth/reset-password` body: `{"token":"<reset-token>","newPassword":"NewExample@123"}`

## 🔹 STEP 3: Vendor Tour Banayein Aur Publish Karein

**Create tour — Method:** POST  
**URL:** `{{baseUrl}}/vendor/tours`  
**Auth:** Bearer `{{vendorToken}}`  
**Headers:** `Content-Type: application/json`

```json
{
  "title": "Manali Mountain Escape",
  "description": "A guided three-day mountain trip.",
  "destination": "Manali",
  "durationDays": 3,
  "pricePerPerson": 12000,
  "capacity": 8,
  "inclusions": ["Hotel", "Breakfast"]
}
```

Response ke tour `_id` ko `tourId` variable mein rakhein. Naya tour `draft` hota hai. Customer ko dikhane ke liye publish karein:

**Method:** PATCH  
**URL:** `{{baseUrl}}/vendor/tours/{{tourId}}`  
**Auth:** Bearer `{{vendorToken}}`

```json
{
  "status": "published"
}
```

Iske baad vendor token ke saath ye APIs test karein:

- `GET {{baseUrl}}/vendor/tours?page=1&limit=20&status=published`
- `GET {{baseUrl}}/vendor/tours/{{tourId}}`
- `GET {{baseUrl}}/vendor/dashboard`
- Tour update: `PATCH {{baseUrl}}/vendor/tours/{{tourId}}` with `{"pricePerPerson":12500}`
- Tour delete: `DELETE {{baseUrl}}/vendor/tours/{{tourId}}` (sirf test tour delete karein)

Tour fields: `title`, `description`, `destination` non-empty string; `durationDays` integer 1–365; `pricePerPerson` non-negative number; `capacity` positive integer; `inclusions` string array; `status` is `draft`, `published`, or `archived`.

## 🔹 STEP 4: Customer User Ko OTP Se Register Karein

**Send OTP — Method:** POST  
**URL:** `{{baseUrl}}/user/auth/send-otp`  
**Headers:** `Content-Type: application/json`

```json
{
  "fullName": "Rahul Kumar",
  "mobileNumber": "9876543210"
}
```

Development setup mein OTP backend console mein `[DEV ONLY] OTP ...` ke saath aata hai; SMS provider connected nahi hai.

**Verify OTP — Method:** POST  
**URL:** `{{baseUrl}}/user/auth/verify-otp`

```json
{
  "mobileNumber": "9876543210",
  "otp": "<console-se-6-digit-otp>"
}
```

OTP verify ke 10 minute ke andar account register karein:

**Method:** POST  
**URL:** `{{baseUrl}}/user/auth/register`

```json
{
  "fullName": "Rahul Kumar",
  "mobileNumber": "9876543210",
  "password": "Example@123",
  "confirmPassword": "Example@123"
}
```

Login karein aur returned token `userToken` variable mein save karein:

**Method:** POST  
**URL:** `{{baseUrl}}/user/auth/login`

```json
{
  "mobileNumber": "9876543210",
  "password": "Example@123"
}
```

User password reset ke liye:

- `POST {{baseUrl}}/user/auth/forgot-password` body: `{"identifier":"9876543210"}`
- `POST {{baseUrl}}/user/auth/reset-password` body: `{"token":"<reset-token>","newPassword":"NewExample@123"}`

## 🔹 STEP 5: Customer Published Tours Dekhe Aur Booking Kare

Published tours bina token dekhein:

**Method:** GET  
**URL:** `{{baseUrl}}/tours?page=1&limit=20&destination=Manali`

Booking ke liye response se published tour ID lein:

**Method:** POST  
**URL:** `{{baseUrl}}/bookings`  
**Auth:** Bearer `{{userToken}}`  
**Headers:** `Content-Type: application/json`

```json
{
  "tourId": "{{tourId}}",
  "travelDate": "2027-02-10",
  "travelers": 2,
  "notes": "Vegetarian meals"
}
```

Server tour se price aur vendor details calculate karta hai. Response booking `_id` ko `bookingId` variable mein rakhein. Phir test karein:

- `GET {{baseUrl}}/bookings?page=1&limit=20` — user token
- `GET {{baseUrl}}/bookings/{{bookingId}}` — user token

## 🔹 STEP 6: Vendor Booking APIs Test Karein

Customer booking ko vendor portal se dekhein:

- `GET {{baseUrl}}/vendor/bookings?page=1&limit=20` — vendor token
- `GET {{baseUrl}}/vendor/bookings/{{bookingId}}` — vendor token
- `GET {{baseUrl}}/vendor/payments?page=1&limit=20` — vendor token; payment list aur currency-wise summary
- `GET {{baseUrl}}/vendor/payments?page=1&limit=20&status=captured` — vendor token; optional status filter (`created`, `authorized`, `captured`, `failed`)

Booking status update:

**Method:** PATCH  
**URL:** `{{baseUrl}}/vendor/bookings/{{bookingId}}/status`  
**Auth:** Bearer `{{vendorToken}}`

```json
{
  "status": "confirmed"
}
```

Allowed status: `inquiry`, `confirmed`, `cancelled`, `completed`. `completed` sirf confirmed booking par aur travel date ke baad ho sakta hai.

Vendor manually inquiry add karne ka API bhi test kar sakte hain:

**Method:** POST  
**URL:** `{{baseUrl}}/vendor/bookings`  
**Auth:** Bearer `{{vendorToken}}`

```json
{
  "customerName": "Neha Sharma",
  "customerEmail": "neha@example.com",
  "customerPhone": "+919876543210",
  "destination": "Manali",
  "travelDate": "2027-02-10",
  "travelers": 2,
  "totalAmount": 24000,
  "currency": "INR",
  "notes": "Vegetarian meals"
}
```

## 🔹 STEP 7: Razorpay Customer Payment Test

Pehle Razorpay **test keys** configured hone chahiye. Booking ke liye order banayein:

**Method:** POST  
**URL:** `{{baseUrl}}/bookings/{{bookingId}}/payment-order`  
**Auth:** Bearer `{{userToken}}`  
**Body:** khali; is API mein client amount nahi bhejta.

Response ke `orderId`, `keyId`, `amount`, `currency` ko Razorpay Standard Checkout test flow mein use karein. Successful Checkout response se asli values lekar verify request bhejein:

**Method:** POST  
**URL:** `{{baseUrl}}/bookings/{{bookingId}}/payment-verification`  
**Auth:** Bearer `{{userToken}}`

```json
{
  "razorpay_order_id": "<checkout-ka-order-id>",
  "razorpay_payment_id": "<checkout-ka-payment-id>",
  "razorpay_signature": "<checkout-ka-64-character-signature>"
}
```

Placeholder values se verification successful nahi hogi. Razorpay Checkout se mile asli test values use karein.

## 🔹 STEP 8: Customer Review APIs Test Karein

Pehle booking vendor se eligible hone par `completed` mark honi chahiye. Phir customer review bheje:

**Method:** POST  
**URL:** `{{baseUrl}}/bookings/{{bookingId}}/review`  
**Auth:** Bearer `{{userToken}}`

```json
{
  "rating": 5,
  "comment": "Great trip and helpful guide."
}
```

Vendor reviews dekhe aur response de:

- `GET {{baseUrl}}/vendor/reviews?page=1&limit=20` — vendor token
- `PATCH {{baseUrl}}/vendor/reviews/{{reviewId}}/response` — vendor token, body: `{"response":"Thank you for travelling with us!"}`

## 🔹 STEP 9: Payout Account Aur Payout APIs

Payout account linking ke liye RazorpayX activation aur test credentials required hain. Isse pehle read API test karein:

- `GET {{baseUrl}}/vendor/payout-account` — vendor token
- `POST {{baseUrl}}/vendor/payout-account` — vendor token, body:

```json
{
  "accountHolderName": "Asha Kumar",
  "accountNumber": "123456789012",
  "ifsc": "HDFC0001234"
}
```

Payout summary/list:

- `GET {{baseUrl}}/vendor/payouts/summary?currency=INR` — vendor token
- `GET {{baseUrl}}/vendor/payouts?page=1&limit=20` — vendor token

Payout request body: `{"amount":24000,"currency":"INR","note":"Completed trips"}`. Is API ko tabhi bhejein jab eligible balance ho aur RazorpayX test setup ho. Live credentials par payout request real money movement initiate kar sakti hai.

## 🔹 STEP 10: Admin Account Aur Admin Payout APIs

Admin register:

**Method:** POST  
**URL:** `{{baseUrl}}/admin/auth/register`

```json
{
  "name": "Test Admin",
  "email": "admin.test@example.com",
  "username": "test.admin",
  "password": "Admin@12345"
}
```

Password mein lowercase, uppercase, number aur special character chahiye. Admin login:

**Method:** POST  
**URL:** `{{baseUrl}}/admin/auth/login`

```json
{
  "identifier": "admin.test@example.com",
  "password": "Admin@12345"
}
```

Response token ko `adminToken` mein save karein. Admin password reset endpoints:

- `POST {{baseUrl}}/admin/auth/forgot-password` body: `{"identifier":"admin.test@example.com"}`
- `POST {{baseUrl}}/admin/auth/reset-password` body: `{"token":"<reset-token>","newPassword":"NewAdmin@12345"}`

Admin payout list:

**Method:** GET  
**URL:** `{{baseUrl}}/admin/vendor-payouts?page=1&limit=20&status=requested`  
**Auth:** Bearer `{{adminToken}}`

Test request ko safely reject karne ke liye:

**Method:** PATCH  
**URL:** `{{baseUrl}}/admin/vendor-payouts/{{payoutId}}/status`  
**Auth:** Bearer `{{adminToken}}`

```json
{
  "status": "rejected",
  "adminNote": "Test request rejected"
}
```

`status: processing` RazorpayX transfer initiate kar sakta hai. Isse live credentials ke saath test na karein.

## 🔹 STEP 11: Health Check Aur Razorpay Webhook

- `GET http://localhost:5000/` — server health check
- `GET {{baseUrl}}/` — API index
- `POST {{baseUrl}}/webhooks/razorpay` — Razorpay se signed raw webhook event; headers `X-Razorpay-Signature` aur `x-razorpay-event-id` required. Isko plain Postman JSON se test na karein; Razorpay Dashboard ke test webhook se bhejein.

## API Count

- Vendor: 24
- Customer/User: 13
- Admin: 6
- Health check + API index + webhook: 3
- **Total: 46 endpoint routes**

## Test Environment Note

Abhi is machine se backend MongoDB Atlas tak connect nahi ho raha tha (Atlas IP allowlist error). Isliye request flows yahan execute/verify nahi hue. Atlas Network Access mein testing machine ka IP allow karke backend start karein, phir upar ke steps Postman mein chalayein. Payment/payout tests ke liye provider ke test credentials use karein.
