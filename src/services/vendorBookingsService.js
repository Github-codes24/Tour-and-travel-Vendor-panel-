import { apiRequest, buildQueryString } from "./apiClient";

/**
 * 12) Fetch vendor dashboard summary.
 * GET /vendor/dashboard
 */
export async function getVendorDashboard() {
  return apiRequest("/vendor/dashboard", {
    method: "GET",
    fallbackError: "Unable to load dashboard data.",
  });
}

/**
 * 13) Create a vendor booking inquiry.
 * POST /vendor/bookings
 */
export async function createVendorBooking(payload) {
  return apiRequest("/vendor/bookings", {
    method: "POST",
    body: payload,
    fallbackError: "Unable to create booking inquiry.",
  });
}

/**
 * 14) List vendor bookings with pagination.
 * GET /vendor/bookings?page=1&limit=20
 */
export async function listVendorBookings({ page = 1, limit = 20, status } = {}) {
  const qs = buildQueryString({ page, limit, status });
  return apiRequest(`/vendor/bookings${qs}`, {
    method: "GET",
    fallbackError: "Unable to load bookings.",
  });
}

/**
 * 15) Get a single booking by ID.
 * GET /vendor/bookings/:bookingId
 */
export async function getVendorBookingById(bookingId) {
  return apiRequest(`/vendor/bookings/${encodeURIComponent(bookingId)}`, {
    method: "GET",
    fallbackError: "Unable to load booking details.",
  });
}

/**
 * 16) Update booking status (inquiry -> confirmed|cancelled, confirmed -> cancelled|completed).
 * PATCH /vendor/bookings/:bookingId/status
 */
export async function updateVendorBookingStatus(bookingId, status) {
  return apiRequest(
    `/vendor/bookings/${encodeURIComponent(bookingId)}/status`,
    {
      method: "PATCH",
      body: { status },
      fallbackError: "Unable to update booking status.",
    },
  );
}
