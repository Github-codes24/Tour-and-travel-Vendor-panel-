
import { recordId } from "../utils/vendorScope";
import { apiRequest, buildQueryString } from "./apiClient";

const normalizeStatus = (status) =>
  String(status || "")
    .trim()
    .toLowerCase()
    .replace(/_/g, " ");

/**
 * Fetch vendor dashboard summary.
 */
export async function getVendorDashboard() {
  return apiRequest("/vendor/dashboard", {
    method: "GET",
    fallbackError: "Unable to load dashboard data.",
  });
}

/**
 * List vendor bookings with pagination.
 */
export async function listVendorBookings({
  page = 1,
  limit = 20,
  status,
} = {}) {
  const qs = buildQueryString({
    page,
    limit,
    status,
  });

  return apiRequest(`/vendor/bookings${qs}`, {
    method: "GET",
    fallbackError: "Unable to load bookings.",
  });
}

/**
 * Get booking details.
 */
export async function getVendorBookingById(bookingId) {
  if (!recordId(bookingId)) {
    throw new Error("Invalid booking ID.");
  }

  return apiRequest(
    `/vendor/bookings/${encodeURIComponent(bookingId)}`,
    {
      method: "GET",
      fallbackError: "Unable to load booking details.",
    }
  );
}

/**
 * Allowed vendor booking status transitions.
 */
export function vendorTransitions(status) {
  switch (normalizeStatus(status)) {
    case "confirmed":
      return [
        "on hold",
        "reschedule requested",
        "cancellation requested",
      ];

    case "on hold":
      return [
        "confirmed",
        "reschedule requested",
        "cancellation requested",
      ];

    default:
      return [];
  }
}

/**
 * Update vendor booking status.
 */
export async function updateVendorBookingStatus(
  bookingId,
  status,
  currentStatus,
  reason,
  extra = {}
) {
  const nextStatus = normalizeStatus(status);
  const current = normalizeStatus(currentStatus);
  const remarks = String(reason || "").trim();

  if (!recordId(bookingId)) {
    throw new Error("Invalid booking ID.");
  }

  if (!vendorTransitions(current).includes(nextStatus)) {
    throw new Error("This booking status change is unavailable.");
  }

  if (!remarks) {
    throw new Error("Reason or remarks are required.");
  }

  const payload = {
    status: nextStatus.replace(/ /g, "_"),
    reason: remarks,
  };

  if (nextStatus === "reschedule requested") {
    const proposedDate = extra.proposedTravelDate;
    const today = new Date();
    const localToday = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");

    if (!proposedDate) {
      throw new Error("Proposed travel date is required.");
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(proposedDate) ||
      Number.isNaN(Date.parse(proposedDate))
    ) {
      throw new Error("Invalid proposed travel date.");
    }

    if (proposedDate < localToday) {
      throw new Error(
        "Proposed travel date cannot be in the past."
      );
    }

    payload.proposedTravelDate = proposedDate;
  }

  if (nextStatus === "cancellation requested") {
    payload.cancellationRemarks = String(
      extra.cancellationRemarks || ""
    ).trim();
  }

  return apiRequest(
    `/vendor/bookings/${encodeURIComponent(bookingId)}/status`,
    {
      method: "PATCH",
      body: payload,
      fallbackError: "Unable to update booking status.",
    }
  );
}

/**
 * Place confirmed booking on hold.
 */
export async function holdVendorBooking(
  bookingId,
  currentStatus,
  reason
) {
  return updateVendorBookingStatus(
    bookingId,
    "on hold",
    currentStatus,
    reason
  );
}

/**
 * Restore an on-hold booking.
 */
export async function restoreVendorBooking(
  bookingId,
  currentStatus,
  reason
) {
  return updateVendorBookingStatus(
    bookingId,
    "confirmed",
    currentStatus,
    reason
  );
}

/**
 * Request booking reschedule.
 */
export async function requestVendorReschedule(
  bookingId,
  currentStatus,
  proposedTravelDate,
  reason
) {
  return updateVendorBookingStatus(
    bookingId,
    "reschedule requested",
    currentStatus,
    reason,
    { proposedTravelDate }
  );
}

/**
 * Request booking cancellation.
 */
export async function requestVendorCancellation(
  bookingId,
  currentStatus,
  reason,
  cancellationRemarks = ""
) {
  return updateVendorBookingStatus(
    bookingId,
    "cancellation requested",
    currentStatus,
    reason,
    { cancellationRemarks }
  );
}
