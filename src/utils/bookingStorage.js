import { ownedBooking, bookingIdOf, currentVendorScope, recordId } from "./vendorScope";
import { storedRows } from "../data/salesStorage";

export const BOOKING_STORAGE_KEY = "tour_bookings";

function available(row, scope) {
  return ownedBooking(row, scope, false);
}

export function getBookings() {
  const scope = currentVendorScope();
  return storedRows(BOOKING_STORAGE_KEY).filter((row) => available(row, scope));
}

function write(bookings) {
  localStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(bookings));
  window.dispatchEvent(new Event("bookings:updated"));
}

export function saveBooking(booking) {
  const scope = currentVendorScope();
  if (!available(booking, scope)) throw new Error("Invalid vendor booking.");
  const bookings = storedRows(BOOKING_STORAGE_KEY);
  const existing = bookings.find((row) => available(row, scope) && bookingIdOf(row) === bookingIdOf(booking));
  if (existing) return existing;
  write([booking, ...bookings]);
  return booking;
}

export function updateBooking(bookingId, patch) {
  const scope = currentVendorScope();
  const bookings = storedRows(BOOKING_STORAGE_KEY);
  const index = bookings.findIndex((row) => available(row, scope) && bookingIdOf(row) === recordId(bookingId));
  if (index < 0) return null;
  const next = { ...bookings[index], ...patch };
  if (!available(next, scope) || bookingIdOf(next) !== recordId(bookingId)) throw new Error("Invalid vendor booking.");
  bookings[index] = next;
  write(bookings);
  return next;
}
