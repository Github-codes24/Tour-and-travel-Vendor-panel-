# Booking APIs ka flow — Manager ke liye simple explanation

## Is document ka purpose

Yeh User Panel ke package aur booking flow ko simple language mein samjhata hai. Is flow mein user package dekhta hai, booking karta hai, payment deta hai, booking status check karta hai, aur zaroorat par cancellation, refund ya review karta hai.

User Panel API ka base path:

    /api/v1/user

Is workspace mein backend PORT=5000 par configured hai, isliye local base URL:

    http://localhost:5000/api/v1/user

Agar deployment ya local setup mein port alag ho, toh URL mein wahi port use hoga.

## Manager ko flow kaise samjhayen

“Pehle user available travel packages dekhta hai. Package select karne ke baad login karke date aur travelers ke details deta hai. Backend date aur seats check karta hai, total amount khud calculate karta hai, aur booking create karta hai. Agar package instant booking hai toh user payment kar sakta hai. Agar booking vendor confirmation wali hai toh payment se pehle vendor ki confirmation zaroori hoti hai. Payment Razorpay se hoti hai; backend payment ko verify karke booking status update karta hai. User apni booking aur payment status dekh sakta hai. Zaroorat padne par cancellation request karta hai. Approval ke baad refund process hota hai. Trip complete hone par user review de sakta hai.”

Login User Auth APIs se hota hai. Login ke baad mila token booking ki protected APIs mein bhejna hota hai. Admin, vendor, aur alag customer-travel APIs is document ke scope mein nahi hain.

## APIs ka seedha matlab

Sabhi paths ke aage /api/v1/user lagta hai, webhook ke liye bhi. “Login zaroori” wali APIs mein Authorization: Bearer <token> header bhejna hota hai.

| # | Method aur endpoint | Login? | Yeh API kya karti hai | Response mein kya milta hai |
|---:|---|---|---|---|
| 1 | GET /packages | Nahi | User ko available/published packages dikhati hai. Destination, price, date aur seats se filter kar sakte hain. | Packages ki list aur page information |
| 2 | GET /packages/:packageId | Nahi | Ek package ka poora detail dikhati hai. | Package detail, travel dates, rating aur reviews |
| 3 | POST /bookings | Haan | User ke liye booking banati hai; date aur seats check karke total server par calculate karti hai. | Booking ID/reference, travelers, total amount aur initial status |
| 4 | GET /bookings | Haan | Logged-in user ki bookings ki list deti hai. | Bookings aur pagination |
| 5 | GET /bookings/:bookingId | Haan | Ek booking ka detail dikhati hai. | Booking, package, payment/cancellation status aur review |
| 6 | POST /bookings/:bookingId/cancel | Haan | Cancellation ki request bhejti hai. Yeh khud cancellation approve ya refund nahi karti. | Cancellation request ka status |
| 7 | POST /bookings/:bookingId/reviews | Haan | Completed trip ke baad rating aur comment submit karti hai. | Saved review |
| 8 | POST /bookings/:bookingId/payment-order | Haan | Eligible booking ke liye Razorpay order banati ya pehle se bana order wapas deti hai. | Razorpay order ID, public key ID, amount aur currency |
| 9 | POST /payments/verify | Haan | Razorpay Checkout se aaye payment details ko verify karti hai. | Payment status aur booking status |
| 10 | GET /bookings/:bookingId/payment | Haan | Booking ka latest payment record dikhati hai. | Payment status/details; payment na ho toh data null |
| 11 | POST /bookings/:bookingId/refund | Haan | Approved cancellation/refund ko Razorpay par submit karti hai. User refund amount khud nahi bhejta. | Refund ID, amount aur current refund status |
| 12 | GET /bookings/:bookingId/refund | Haan | Refund ka status check karti hai. | Refund status; refund na ho toh data null |
| 13 | POST /payments/razorpay/webhook | Nahi | Razorpay server se payment/refund ke updates receive karti hai. Ismein user login token ke badle Razorpay signature check hota hai. | Event receive hua ya duplicate tha |

### Kuch important outputs ka matlab

- Booking create hone par status aam taur par pending hota hai. Response mein bookingReference user ko dikhaya ja sakta hai.
- totalAmount backend package price aur travelers count se nikalta hai. Frontend se bheje gaye total par bharosa nahi hota.
- payment-order response ka amount paise mein hota hai. Jaise ₹24,000 ka order amount 2400000 hoga.
- Payment verify response mein paymentStatus paid aaye tabhi frontend payment successful dikhaye.
- Cancellation status requested ka matlab request bheji gayi hai; approval abhi baaki hai.
- Refund status processing ka matlab refund provider ke paas process ho raha hai; yeh completed hone ki guarantee nahi hai.
- Webhook background update ka zariya hai, user-facing button/API nahi.

## Step-by-step flow

1. Package screen kholne par frontend GET /packages call karta hai.
2. User package choose kare toh GET /packages/:packageId se detail dikhayi jaati hai.
3. User login karta hai. Login se mila JWT token booking requests mein bheja jata hai.
4. Booking form POST /bookings ko packageId, travelDate, aur travelers deta hai.
5. Backend package/date/seats validate karta hai, amount calculate karta hai, aur booking save karta hai.
6. Instant booking eligible ho toh frontend POST /bookings/:bookingId/payment-order call karke Razorpay Checkout kholta hai. Request-mode booking mein pehle vendor confirmation chahiye.
7. Checkout ke baad frontend POST /payments/verify ko Razorpay ke order ID, payment ID, aur signature bhejta hai.
8. Frontend GET /bookings/:bookingId aur GET /bookings/:bookingId/payment se latest status dekh sakta hai. Razorpay webhook bhi backend status update karta hai.
9. Cancellation ke liye user POST /bookings/:bookingId/cancel karta hai. Approval process alag hai.
10. Approval aur payment conditions poori hone par POST /bookings/:bookingId/refund refund submit karta hai. GET /bookings/:bookingId/refund se status dekha ja sakta hai.
11. Trip complete hone ke baad user POST /bookings/:bookingId/reviews se review bhej sakta hai.

## Booking status ko simple tareeke se samjhayen

- pending: booking bani hai, lekin abhi final confirmed nahi.
- confirmed: booking confirm ho chuki hai.
- completed: trip complete hai.
- cancelled: booking cancel ho chuki hai.

Payment alag status hota hai: pending, processing, paid, failed, partially_refunded, ya refunded. Booking status aur payment status ko frontend par alag-alag dikhana chahiye.

Cancellation aur refund bhi alag cheezein hain: cancellation request bhejne se refund turant complete nahi hota. Cancellation approve hone aur refund provider se process hone ke baad status update hota hai.

## Testing ka result aur uski limit

Automated command:

    npm test

Result: 12 tests passed, 0 failed.

Tests Express ke API routes aur request/response behavior ko check karte hain, jisme package, booking, cancellation, review, payment, refund, aur webhook flows shamil hain. Test ke dauran database operations aur Razorpay provider mocked the. Isliye yeh live production database ya real Razorpay transaction ka test nahi tha.

## Agar manager pooche “tumne kya follow kiya?”

Aap simple taur par keh sakte hain:

“Humne user journey ke order mein APIs rakhi hain: package dekhna, booking banana, payment order lena, payment verify karna, status track karna, cancellation/refund handle karna, aur trip complete hone par review dena. Amount backend calculate karta hai aur payment status backend verify karta hai. Automated tests pass hue; live Razorpay/database test alag environment credentials ke saath karna hoga.”

