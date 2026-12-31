# User Panel Booking APIs — Frontend Integration Guide

Version: 1.0  
Module: User Panel  
Local base URL: http://localhost:5000/api/v1/user  
Local server configuration checked in this workspace: PORT=5000. The supplied Auth document shows port 6000; use the port that the backend is actually started with, and configure one shared API_BASE_URL in the frontend.

This guide documents the User Panel routes mounted under /api/v1/user. It includes package browsing, bookings, cancellation, reviews, Razorpay payment/refunds, request/response examples, and frontend integration notes. IDs and values in examples are illustrative.

## 1. Quick endpoint reference

| # | Method | Endpoint (relative to base URL) | Login required | What it does |
|---:|---|---|---|---|
| 1 | GET | /packages | No | Lists published packages with filters and pagination |
| 2 | GET | /packages/:packageId | No | Returns package details and review summary |
| 3 | POST | /bookings | Yes | Creates a booking and reserves seats |
| 4 | GET | /bookings | Yes | Lists the logged-in user's bookings |
| 5 | GET | /bookings/:bookingId | Yes | Returns one of the logged-in user's bookings |
| 6 | POST | /bookings/:bookingId/cancel | Yes | Requests cancellation |
| 7 | POST | /bookings/:bookingId/reviews | Yes | Submits a review after the trip |
| 8 | POST | /bookings/:bookingId/payment-order | Yes | Creates or reuses a Razorpay order |
| 9 | POST | /payments/verify | Yes | Verifies a Razorpay Checkout payment |
| 10 | GET | /bookings/:bookingId/payment | Yes | Reads the latest payment status |
| 11 | POST | /bookings/:bookingId/refund | Yes | Submits the refund after approval |
| 12 | GET | /bookings/:bookingId/refund | Yes | Reads refund status |
| 13 | POST | /payments/razorpay/webhook | No user JWT | Receives signed Razorpay server events |

Every endpoint above is prefixed by http://localhost:5000/api/v1/user. The webhook full URL is http://localhost:5000/api/v1/user/payments/razorpay/webhook.

## 2. Shared request and response rules

### Request headers

For JSON request bodies:

    Content-Type: application/json

For all protected endpoints:

    Authorization: Bearer <JWT_TOKEN>

Use the token returned from POST /api/v1/user/auth/login. Package browsing is public. Do not attach a user token to the Razorpay webhook; Razorpay sends its signature headers.

### Common response shapes

Successful responses use this shape:

    {
      "success": true,
      "message": "Human-readable result",
      "data": {}
    }

Errors use this shape:

    {
      "success": false,
      "message": "Reason the request failed"
    }

The frontend should check both HTTP status and success. Do not treat an HTTP 200 alone as a paid booking; inspect data.paymentStatus.

Common status codes:
- 200: request succeeded.
- 201: booking, review, order, or refund resource was created.
- 400: invalid request fields, signature, or payment details.
- 401: login token is missing, invalid, or expired.
- 404: package, booking, or payment order was not found/available.
- 409: request conflicts with booking, seat, payment, cancellation, or review state.
- 500: unexpected backend error.
- 502: payment provider connection/response error.
- 503: Razorpay credentials or webhook configuration is missing.

## 3. Package APIs

### 3.1 List packages

Method: GET  
Endpoint: /packages  
Full URL: http://localhost:5000/api/v1/user/packages  
Login: Not required  
Description: Lists only active packages which are approved and published.

Optional query parameters:
- destination: destination text, case-insensitive.
- minPrice and maxPrice: price-per-person range.
- date: departure start date in YYYY-MM-DD format.
- travelers: only include dates with at least this many available seats.
- page: page number; defaults to 1.
- limit: results per page; defaults to 12, maximum 50.

Example request:
    GET /api/v1/user/packages?destination=Goa&minPrice=5000&maxPrice=25000&date=2027-01-20&travelers=2&page=1&limit=12

Example success — 200:
    {
      "success": true,
      "message": "Packages retrieved successfully",
      "data": {
        "items": [
          {
            "_id": "<PACKAGE_ID>",
            "title": "Goa Beach Holiday",
            "destination": "Goa",
            "description": "A sample package description",
            "duration": { "days": 5, "nights": 4 },
            "pricePerPerson": 12000,
            "currency": "INR",
            "itinerary": [],
            "inclusions": [],
            "images": [],
            "travelDates": [
              {
                "startDate": "2027-01-20",
                "endDate": "2027-01-24",
                "availableSeats": 8
              }
            ],
            "bookingMode": "instant"
          }
        ],
        "pagination": {
          "page": 1,
          "limit": 12,
          "total": 1,
          "pages": 1
        }
      }
    }

Output explanation:
- items is the package card data for the current page.
- pricePerPerson and currency are the displayed price basis.
- travelDates lists departure windows and currently available seats.
- bookingMode is instant or request; request bookings require vendor confirmation before payment.
- pagination.pages can be 0 when there are no results.
- If filters match nothing, the API returns 200 with items: [].
- Invalid price values/ranges return 400.

### 3.2 Get package details

Method: GET  
Endpoint: /packages/:packageId  
Full URL: http://localhost:5000/api/v1/user/packages/<PACKAGE_ID>  
Login: Not required  
Description: Returns the selected published package, its itinerary/inclusions/images/travel dates, booking mode, average review rating, review count, and up to ten recent reviews.

Example success — 200:
    {
      "success": true,
      "message": "Package retrieved successfully",
      "data": {
        "_id": "<PACKAGE_ID>",
        "title": "Goa Beach Holiday",
        "destination": "Goa",
        "description": "A sample package description",
        "duration": { "days": 5, "nights": 4 },
        "pricePerPerson": 12000,
        "currency": "INR",
        "itinerary": [],
        "inclusions": [],
        "images": [],
        "travelDates": [],
        "bookingMode": "instant",
        "rating": 4.5,
        "reviewCount": 2,
        "recentReviews": [
          {
            "rating": 5,
            "comment": "Great trip",
            "createdAt": "2026-12-01T10:00:00.000Z",
            "userId": { "fullName": "Sample User" }
          }
        ]
      }
    }

404 means the ID is invalid or the package is not active, published, and approved.

## 4. Booking APIs

### 4.1 Create booking

Method: POST  
Endpoint: /bookings  
Full URL: http://localhost:5000/api/v1/user/bookings  
Login: Required  
Description: Validates the package/date/seats, reserves seats, calculates price on the backend, and creates the logged-in user's booking. Do not send totalAmount or price from the frontend.

Request body:
    {
      "packageId": "<PACKAGE_ID>",
      "travelDate": "2027-01-20",
      "travelers": [
        { "fullName": "Aarav Sharma", "age": 29 },
        { "fullName": "Meera Sharma", "age": 27 }
      ]
    }

Field rules:
- packageId: required valid MongoDB ID.
- travelDate: required YYYY-MM-DD, must be today or a future date, and must match an available departure.
- travelers: required array with 1–20 travelers.
- travelers[].fullName: required string, 2–100 characters.
- travelers[].age: required integer from 1 to 120.

Example success — 201, instant package:
    {
      "success": true,
      "message": "Booking created. Complete payment to confirm it.",
      "data": {
        "_id": "<BOOKING_ID>",
        "bookingReference": "BK-<REFERENCE>",
        "userId": "<USER_ID>",
        "packageId": "<PACKAGE_ID>",
        "packageSnapshot": {
          "title": "Goa Beach Holiday",
          "destination": "Goa",
          "startDate": "2027-01-20",
          "endDate": "2027-01-24",
          "pricePerPerson": 12000,
          "currency": "INR"
        },
        "travelers": [
          { "fullName": "Aarav Sharma", "age": 29 },
          { "fullName": "Meera Sharma", "age": 27 }
        ],
        "totalTravelers": 2,
        "totalAmount": 24000,
        "bookingMode": "instant",
        "status": "pending",
        "paymentStatus": "pending",
        "cancellation": {
          "status": "not_requested",
          "refundStatus": "not_requested"
        },
        "createdAt": "2026-12-11T10:00:00.000Z",
        "updatedAt": "2026-12-11T10:00:00.000Z"
      }
    }

For a request-mode package, the success message is “Booking request submitted for vendor confirmation.” The booking is not eligible for payment until the vendor confirms it.

Possible errors:
- 400: packageId/date/traveler data is invalid.
- 401: user token is missing or invalid.
- 404: package is not available.
- 409: selected date/seats are unavailable or package price cannot be used.

### 4.2 List my bookings

Method: GET  
Endpoint: /bookings  
Full URL: http://localhost:5000/api/v1/user/bookings  
Login: Required  
Description: Returns only the signed-in user's bookings, newest first.

Optional query:
- status: pending, confirmed, completed, or cancelled.
- page: defaults to 1.
- limit: defaults to 12, maximum 50.

Example request:
    GET /api/v1/user/bookings?status=confirmed&page=1&limit=12

Example success — 200:
    {
      "success": true,
      "message": "Bookings retrieved successfully",
      "data": {
        "items": [
          {
            "_id": "<BOOKING_ID>",
            "bookingReference": "BK-<REFERENCE>",
            "packageSnapshot": {
              "title": "Goa Beach Holiday",
              "destination": "Goa",
              "startDate": "2027-01-20",
              "endDate": "2027-01-24",
              "pricePerPerson": 12000,
              "currency": "INR"
            },
            "totalTravelers": 2,
            "totalAmount": 24000,
            "bookingMode": "instant",
            "status": "confirmed",
            "paymentStatus": "paid",
            "createdAt": "2026-12-11T10:00:00.000Z"
          }
        ],
        "pagination": { "page": 1, "limit": 12, "total": 1, "pages": 1 }
      }
    }

An unsupported status value is ignored by the current service; use only the documented status values.

### 4.3 Get booking details

Method: GET  
Endpoint: /bookings/:bookingId  
Full URL: http://localhost:5000/api/v1/user/bookings/<BOOKING_ID>  
Login: Required  
Description: Returns the booking with package details and the review if one exists. A user can only retrieve their own booking.

Example success — 200:
    {
      "success": true,
      "message": "Booking retrieved successfully",
      "data": {
        "_id": "<BOOKING_ID>",
        "bookingReference": "BK-<REFERENCE>",
        "packageId": {
          "_id": "<PACKAGE_ID>",
          "title": "Goa Beach Holiday",
          "destination": "Goa"
        },
        "packageSnapshot": {
          "title": "Goa Beach Holiday",
          "destination": "Goa",
          "startDate": "2027-01-20",
          "endDate": "2027-01-24",
          "pricePerPerson": 12000,
          "currency": "INR"
        },
        "travelers": [{ "fullName": "Aarav Sharma", "age": 29 }],
        "totalTravelers": 1,
        "totalAmount": 12000,
        "bookingMode": "instant",
        "status": "confirmed",
        "tripStatus": "upcoming",
        "paymentStatus": "paid",
        "cancellation": { "status": "not_requested", "refundStatus": "not_requested" },
        "review": null
      }
    }

404 means the booking does not exist or is not owned by this user.

### 4.4 Request cancellation

Method: POST  
Endpoint: /bookings/:bookingId/cancel  
Full URL: http://localhost:5000/api/v1/user/bookings/<BOOKING_ID>/cancel  
Login: Required  
Description: Submits the user's request for policy review. This call does not itself approve cancellation or send money back.

Request body (reason is optional):
    { "reason": "Change in travel plans" }

Example success — 200:
    {
      "success": true,
      "message": "Cancellation request submitted for policy review",
      "data": {
        "_id": "<BOOKING_ID>",
        "cancellation": {
          "status": "requested",
          "reason": "Change in travel plans",
          "requestedAt": "2026-12-11T10:00:00.000Z",
          "approvedRefundAmount": null,
          "refundStatus": "requested"
        }
      }
    }

When booking paymentStatus is not paid, refundStatus starts as not_requested. A 409 is returned if the trip has started, the booking is completed/cancelled, or cancellation is already pending. reason is stored up to 500 characters.

### 4.5 Submit review

Method: POST  
Endpoint: /bookings/:bookingId/reviews  
Full URL: http://localhost:5000/api/v1/user/bookings/<BOOKING_ID>/reviews  
Login: Required  
Description: Submits a single review for a completed trip.

Request body:
    { "rating": 5, "comment": "Great trip and helpful guide." }

Fields: rating is required integer 1–5; comment is optional and maximum 2000 characters.

Example success — 201:
    {
      "success": true,
      "message": "Review submitted successfully",
      "data": {
        "_id": "<REVIEW_ID>",
        "bookingId": "<BOOKING_ID>",
        "packageId": "<PACKAGE_ID>",
        "userId": "<USER_ID>",
        "rating": 5,
        "comment": "Great trip and helpful guide.",
        "createdAt": "2026-12-11T10:00:00.000Z"
      }
    }

400 means rating/comment is invalid. 409 means the trip is not completed or a review already exists. 404 means the booking is missing or belongs to someone else.

## 5. Payment and refund APIs (Razorpay)

### 5.1 Create payment order

Method: POST  
Endpoint: /bookings/:bookingId/payment-order  
Full URL: http://localhost:5000/api/v1/user/bookings/<BOOKING_ID>/payment-order  
Login: Required  
Request body: None.  
Description: Creates a Razorpay order for the booking, using the backend-stored amount. The response fields are used to open Razorpay Checkout.

Example success — 201:
    {
      "success": true,
      "message": "Payment order created successfully",
      "data": {
        "keyId": "<RAZORPAY_KEY_ID>",
        "orderId": "order_<ORDER_ID>",
        "amount": 2400000,
        "currency": "INR",
        "bookingReference": "BK-<REFERENCE>"
      }
    }

amount is in paise (INR × 100). keyId is the public checkout key; never send the key secret to the browser.

409 is returned if the booking is not eligible (e.g. request not confirmed, already paid, cancelled/completed, or cancellation under review). 503 means backend Razorpay keys are missing; 502 means provider connection/response failed.

### 5.2 Verify checkout payment

Method: POST  
Endpoint: /payments/verify  
Full URL: http://localhost:5000/api/v1/user/payments/verify  
Login: Required  
Description: Verifies the Checkout signature, fetches payment details from Razorpay, checks order/amount/currency, and updates payment and booking states.

Request body: use the exact fields returned by Razorpay Checkout:
    {
      "razorpay_order_id": "order_<ORDER_ID>",
      "razorpay_payment_id": "pay_<PAYMENT_ID>",
      "razorpay_signature": "<CHECKOUT_SIGNATURE>"
    }

Example success — 200, captured:
    {
      "success": true,
      "message": "Payment status verified",
      "data": {
        "paymentStatus": "paid",
        "bookingId": "<BOOKING_ID>",
        "bookingStatus": "confirmed"
      }
    }

If Razorpay reports authorized but not captured, paymentStatus may be authorized and booking remains awaiting final status. Refresh status or wait for webhook. Do not show “paid” until the API returns paid or the payment-status API confirms it.

Errors: 400 missing/mismatched payment data or invalid signature; 401 auth; 404 order/booking not found; 502 provider error; 503 missing credentials.

### 5.3 Get payment status

Method: GET  
Endpoint: /bookings/:bookingId/payment  
Full URL: http://localhost:5000/api/v1/user/bookings/<BOOKING_ID>/payment  
Login: Required  
Description: Returns the latest payment record for this user's booking. data is null if no order/payment record exists yet.

Example success — 200:
    {
      "success": true,
      "message": "Payment status retrieved",
      "data": {
        "razorpayOrderId": "order_<ORDER_ID>",
        "razorpayPaymentId": "pay_<PAYMENT_ID>",
        "amountPaise": 2400000,
        "currency": "INR",
        "status": "captured",
        "createdAt": "2026-12-11T10:00:00.000Z",
        "updatedAt": "2026-12-11T10:00:00.000Z"
      }
    }

Payment record status values are created, authorized, captured, failed. Booking paymentStatus uses pending, processing, paid, partially_refunded, refunded, failed.

### 5.4 Submit approved refund

Method: POST  
Endpoint: /bookings/:bookingId/refund  
Full URL: http://localhost:5000/api/v1/user/bookings/<BOOKING_ID>/refund  
Login: Required  
Request body: None.  
Description: Sends the already-approved refund amount to Razorpay. Cancellation must be approved, the booking must be paid, and a captured payment must exist. The client cannot choose the refund amount.

Example success — 201:
    {
      "success": true,
      "message": "Approved refund submitted",
      "data": {
        "bookingId": "<BOOKING_ID>",
        "razorpayRefundId": "rfnd_<REFUND_ID>",
        "amountPaise": 2400000,
        "currency": "INR",
        "status": "processing",
        "createdAt": "2026-12-11T10:00:00.000Z",
        "updatedAt": "2026-12-11T10:00:00.000Z"
      }
    }

409 means refund conditions are not satisfied or existing refund data conflicts. 502/503 indicate provider/configuration problems. The refund may remain processing until a Razorpay webhook confirms it.

### 5.5 Get refund status

Method: GET  
Endpoint: /bookings/:bookingId/refund  
Full URL: http://localhost:5000/api/v1/user/bookings/<BOOKING_ID>/refund  
Login: Required  
Description: Returns the refund record. data is null if no refund has been submitted.

Example success — 200:
    {
      "success": true,
      "message": "Refund status retrieved",
      "data": {
        "razorpayRefundId": "rfnd_<REFUND_ID>",
        "amountPaise": 2400000,
        "currency": "INR",
        "status": "processing",
        "createdAt": "2026-12-11T10:00:00.000Z",
        "updatedAt": "2026-12-11T10:00:00.000Z"
      }
    }

Refund status values: processing, completed, failed.

### 5.6 Razorpay webhook

Method: POST  
Endpoint: /payments/razorpay/webhook  
Full URL: http://localhost:5000/api/v1/user/payments/razorpay/webhook  
Caller: Razorpay server; no user JWT.  
Required headers:
    Content-Type: application/json
    x-razorpay-signature: <WEBHOOK_SIGNATURE>
    x-razorpay-event-id: <UNIQUE_EVENT_ID>

Description: Verifies the signature over the raw request body, then processes payment.captured, payment.failed, refund.processed, and refund.failed events. Repeated event IDs are acknowledged as duplicates and not applied twice.

Example success — 200:
    { "success": true, "received": true, "duplicate": false }

A repeated event may return duplicate: true. Errors: 400 invalid payload/signature/event ID or amount mismatch; 503 webhook secret is missing. Configure this full URL in Razorpay Dashboard and use the same webhook secret on the backend.

## 6. Frontend integration example

Set one base URL and send the JWT only when the user is signed in:

    const API_BASE = "http://localhost:5000/api/v1/user";

    async function apiRequest(path, { token, ...options } = {}) {
      const response = await fetch(API_BASE + path, {
        ...options,
        headers: {
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: "Bearer " + token } : {}),
          ...options.headers
        }
      });
      const body = await response.json();
      if (!response.ok || body.success === false) {
        const error = new Error(body.message || "Request failed");
        error.status = response.status;
        throw error;
      }
      return body.data;
    }

Create booking:

    const booking = await apiRequest("/bookings", {
      method: "POST",
      token,
      body: JSON.stringify({
        packageId,
        travelDate,
        travelers
      })
    });

Payment integration sequence:
1. Call POST /bookings/{bookingId}/payment-order with the user's token.
2. Load Razorpay Checkout in the frontend and pass keyId, orderId, amount, currency, and bookingReference from the response.
3. In Checkout's success handler, POST razorpay_order_id, razorpay_payment_id, and razorpay_signature to /payments/verify with the user's token.
4. Show paid/confirmed only when verification returns paymentStatus: paid. If authorized, poll GET /bookings/{bookingId}/payment or refresh booking details; the webhook can update status.
5. Never put RAZORPAY_KEY_SECRET or RAZORPAY_WEBHOOK_SECRET in frontend code.

The exact Razorpay Checkout script/version and UI configuration belong to the frontend project. Backend order creation and verification endpoints above are the integration contract.

## 7. Recommended screens and state mapping

- Package list/detail: call public package APIs; render price, departure dates, remaining seats, rating, and reviews.
- Booking form: submit traveler names/ages and selected travelDate; use booking.totalAmount from the response as the displayed server-calculated total.
- Booking confirmation: show bookingReference, status, paymentStatus, and next action.
- Payment action: enable only when order creation succeeds; handle 409 by refreshing booking details and showing the current eligibility/status.
- Cancellation screen: display cancellation.status and refundStatus separately. A requested cancellation is not yet approved/refunded.
- Refund screen: display processing until the API/webhook changes it to completed or failed.
- Review form: show only for a completed trip; still handle 409 from the backend.

## 8. Status values

Booking status: pending, confirmed, completed, cancelled.  
Trip status: upcoming, in_progress, completed.  
Booking paymentStatus: pending, processing, paid, partially_refunded, refunded, failed.  
Cancellation status: not_requested, requested, approved, rejected.  
Cancellation refundStatus: not_requested, requested, processing, completed, failed.  
Payment record status: created, authorized, captured, failed.  
Refund record status: processing, completed, failed.

## 9. Test results and coverage

Command run: npm test  
Result: 12 tests passed, 0 failed.

The existing HTTP-level test suite exercises the package list/details, booking create/list/detail, cancellation, review, payment order, payment verification, payment status, refund submit/status, Razorpay webhook signature/duplicate handling, and the documented auth flow. It also checks important rejection paths such as missing login, invalid travel date, early review, and refund-before-approval.

Test boundary: tests run the Express application and mock MongoDB model operations and Razorpay network responses. This confirms route/request/response logic against test fixtures; it is not a live production database or live Razorpay transaction test. Use test Razorpay credentials and a configured test database for end-to-end environment validation.

## 10. Route and environment notes

- This document covers the User Panel routes mounted at /api/v1/user.
- The project also exposes a separate customer-travel route group at /api/v1/tours and /api/v1/bookings with a different session middleware. Those routes are not interchangeable with the User Panel endpoints above.
- Current workspace PORT is 5000. The supplied Auth document mentions 6000; align the frontend API_BASE with the running backend.
- Razorpay payment APIs require RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the backend. Webhook processing also requires RAZORPAY_WEBHOOK_SECRET.
- Frontend receives amounts in paise for Razorpay Checkout; booking totalAmount is in rupees.

