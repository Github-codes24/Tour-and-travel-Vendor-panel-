# Integration report (30 Dec 2026)

## Run (two terminals)
    cd backend && npm install && npm run dev      # must listen on 5001
    cd frontend && npm install && npm run dev     # http://localhost:5173

backend/.env: copy your existing one (or .env.example) and set PORT=5001, MONGODB_URI, JWT_SECRET.
Your old .env had PORT=5000; with that, the frontend cannot connect.
frontend/.env: VITE_API_BASE_URL=http://localhost:5001/api/v1 (without it, dev mode uses browser storage).

## API mapping (prefix /api/v1; all vendor routes need Bearer token)
| Module | Method and path | Request | Response data |
|---|---|---|---|
| Auth | POST /vendor/auth/login | identifier, password | token, vendor |
| Auth | GET /vendor/auth/profile | | vendor |
| Enquiry | GET /vendor/enquiries | ?status&search | array |
| Enquiry | GET /vendor/enquiries/:enquiryId | | enquiry |
| Enquiry | PATCH /vendor/enquiries/:enquiryId | status, followUpDate, message | enquiry |
| Callback | GET /vendor/calls | ?enquiryId | array |
| Callback | POST /vendor/calls/enquiry/:enquiryId | notes, followUpDate | call |
| Reports | GET /vendor/reports/{overview, sales, bookings, revenue, package-performance, customer-insights, expenses, profit-loss} | ?from&to where the report is dated | report object |
| Security | PUT /vendor/settings/change-password | currentPassword, newPassword (8-128) | message; 400 if wrong |
| Settings | GET /vendor/settings | | profile, security, settings |
| Settings | PUT /vendor/settings | emailNotifications, smsNotifications, loginAlerts, twoFactorEnabled (booleans) | settings |
| Profile | PATCH /vendor/profile | name, mobileNumber | vendor |

## Missing or unsupported (controls disabled and labelled, nothing faked)
- Email / mobile verification
- Two-factor sign-in (the flag can be stored, but login never checks it)
- Log out from all devices; server-side logout (logout clears the token on this device)
- Account deactivation / deletion requests
- Booking, payment, package and support notification preferences
- Saving Business Profile fields other than contact person and mobile number
- Linking quotations to server enquiries

## Testing actually done (MongoDB 6.0, backend on 5001, Vite dev server, headless Chromium)
- 49 API calls: all behaved correctly, including 401, 403 (vendor on admin route), 404 and cross-vendor access.
- Browser: 29 vendor pages opened with no "Route not found"; detail pages with other IDs were not all opened.
  Login, enquiry list/detail, callback note, settings save, password change, logout, expired session,
  profile save and refresh persistence passed.
- Production build passes. Lint: 22 older errors remain in untouched code (was 27); none added.
- Unit tests: 18 pass, 4 fail. The same 4 fail on the original code.
- Not tested: empty-data charts against real bookings, SMS/email delivery, Razorpay, your own database.

## Files changed (compared with TourTravel-full-project)
Frontend new: src/services/vendorSettingsService.js, src/services/vendorEnquiriesService.js (from vendor-panel-integrated)
Frontend modified: src/App.jsx, pages/vendor/{SecuritySettings, EnquiriesCallbacks, BusinessProfile}.jsx,
services/apiClient.js (default port 5001), .env.example
Backend: taken from the security_and_settings ZIP (adds settings controller, service, routes, validator,
Vendor model fields, route mount). Only .env.example port changed here.

## Still worth fixing (not changed)
- Dashboard, Customers, Quotations, Support, Notifications and Calendar still use browser/demo data in places.
- Business Profile shows sample defaults for fields the server does not store.
- Changing the password does not expire tokens already issued; login has no rate limit.
- Some invalid input (for example a bad follow-up date) returns 500 instead of 400.
