import { listVendorBookings } from "./vendorBookingsService";
import { getBookings } from "../utils/bookingStorage";
import { listTours } from "./vendorToursService";
import { readVendorPages } from "./vendorPages";
import { mapApiTourToPackage } from "../utils/tourAdapters";
import { belongsToVendor, currentVendorScope, recordId, bookingIdOf, ownedBooking, packageIdOf } from "../utils/vendorScope";
import { saveRows, storedRows } from "../data/salesStorage";
import { PACKAGE_STORAGE_KEY } from "../utils/tripData";
import { isValidKey, todayKey, toDateKey } from "../utils/dateUtils";
import { paise } from "../data/customerPayments";
import initialPackages from "../data/Package";

const BLOCKED_DATES_KEY = "tour_vendor_calendar_blocked_v1";

export function blockedDates(scope = currentVendorScope()) {
  return storedRows(BLOCKED_DATES_KEY).filter((row) => belongsToVendor(row, scope) && isValidKey(row.date))
    .map((row) => row.date);
}

export function saveBlockedDates(dates) {
  const scope = currentVendorScope();
  if (!scope) throw new Error("Vendor profile unavailable.");
  const others = storedRows(BLOCKED_DATES_KEY).filter((row) => !belongsToVendor(row, scope));
  saveRows(BLOCKED_DATES_KEY, [...others, ...[...dates].map((date) => ({ date, vendorId: scope.id }))]);
}

export function saveCalendarPackages(packages, scope = currentVendorScope()) {
  if (!scope || scope.id !== currentVendorScope()?.id) throw new Error("Vendor session changed.");
  const saved = storedRows(PACKAGE_STORAGE_KEY);
  for (const pkg of packages) {
    const id = recordId(pkg);
    if (!id || !belongsToVendor(pkg, scope, true)) throw new Error("Invalid package.");
    const index = saved.findIndex((row) => belongsToVendor(row, scope) && recordId(row) === id);
    const row = { ...saved[index], ...pkg, id, vendorId: scope.id };
    if (index < 0) saved.push(row);
    else saved[index] = row;
  }
  saveRows(PACKAGE_STORAGE_KEY, saved);
}

// My Packages supplies the published tour and base price. Calendar edits are
// local to this browser until the backend supports departure management.
export async function loadVendorCatalog() {
  const scope = currentVendorScope();
  if (!scope) throw new Error("Vendor profile unavailable.");
  const current = () => currentVendorScope()?.id === scope.id;
  let remote = null;
  if (!scope.local) {
    try {
      remote = await readVendorPages(listTours, "tours", current);
    } catch {
      remote = null;
    }
  }
  if (!current()) throw new Error("Vendor session changed.");
  const local = storedRows(PACKAGE_STORAGE_KEY).filter((row) => belongsToVendor(row, scope));
  const calendar = new Map(local.map((row) => [recordId(row), row]));
  const packages = new Map();
  const demo = initialPackages.map((pkg, index) => ({
    ...pkg,
    id: recordId(pkg.id) || `DEMO-P${index + 1}`,
    vendorId: scope.id,
  }));
  const source = remote?.length ? remote : local.length ? local : demo;
  for (const raw of source) {
    const id = recordId(raw);
    if (!id || !belongsToVendor(raw, scope, true)) continue;
    const pkg = mapApiTourToPackage(raw);
    const saved = calendar.get(id);
    const settings = saved ? {
      departures: saved.departures ?? pkg.departures, departure: saved.departure ?? pkg.departure,
      bookingDeadline: saved.bookingDeadline ?? pkg.bookingDeadline,
      minGroupSize: saved.minGroupSize ?? pkg.minGroupSize,
      maxGroupSize: saved.maxGroupSize ?? pkg.maxGroupSize,
      priceIncludesTax: saved.priceIncludesTax ?? pkg.priceIncludesTax,
    } : {};
    packages.set(id, { ...pkg, ...settings, id, vendorId: scope.id, serverDepartures: remote?.length ? pkg.departures : null });
  }
  return [...packages.values()];
}

// The calendar's booked count may already include the confirmed bookings.
// Use the larger count, and keep this read-only observation out of saved edits.
export async function loadAvailableCatalog() {
  const scope = currentVendorScope();
  if (!scope) throw new Error("Vendor profile unavailable.");
  const active = () => currentVendorScope()?.id === scope.id;
  const [catalog, bookings] = await Promise.all([
    loadVendorCatalog(), scope.local ? getBookings() : readVendorPages(listVendorBookings, "bookings", active),
  ]);
  if (!active()) throw new Error("Vendor session changed.");
  const byId = new Map(catalog.map((pkg) => [pkg.id, pkg]));
  const seen = new Set();
  for (const row of bookings) {
    if (!ownedBooking(row, scope) || !["confirmed", "completed"].includes(
      String(row.status ?? row.bookingStatus ?? row.booking_status).toLowerCase())) continue;
    const pkg = byId.get(packageIdOf(row));
    const date = toDateKey(row.travelDate ?? row.departureDate ?? row.date ?? row.travel_date);
    const id = bookingIdOf(row);
    if (!pkg || !date || seen.has(id)) continue;
    seen.add(id);
    const guests = row.travelers ?? row.travellers ?? row.numberOfTravellers ?? row.pax;
    const count = Array.isArray(guests) ? guests.length : Number(guests);
    pkg.reservations ??= {};
    pkg.reservations[date] = (pkg.reservations[date] ?? 0) + (Number.isSafeInteger(count) && count > 0 ? count : NaN);
  }
  return catalog;
}

const services = {
  hotel: ["hotel", "hotels", "accommodation"],
  food: ["food", "meal", "meals"],
  transport: ["transport", "transfers", "transfer", "transportation"],
  sightseeing: ["sightseeing"],
};

export function packageTerms(pkg, date, travellers, blocked = []) {
  const included = new Set();
  for (const item of pkg?.inclusions || []) {
    const name = String(item?.key ?? item?.name ?? item).toLowerCase().trim();
    for (const [key, labels] of Object.entries(services)) {
      if (labels.includes(name)) included.add(key);
    }
  }
  if ([true, "true", "included", "yes"].includes(pkg?.priceIncludesTax)) included.add("tax");
  const days = Object.keys(pkg?.departures ?? {}).filter(isValidKey).sort();
  if (!days.length && isValidKey(pkg?.departure)) days.push(pkg.departure);
  const entry = pkg?.departures?.[date];
  const fixed = pkg?.pricingModel === "fixed" || pkg?.pricingType === "fixed" || pkg?.fixedPricing === true;
  const remote = pkg?.serverDepartures?.[date];
  const price = paise(entry?.adultPrice ?? entry?.price ?? pkg?.fixedPrice ?? pkg?.pricePerPerson ?? pkg?.price);
  const capacity = Math.min(Number(entry?.totalSeats ?? pkg?.seats ?? pkg?.capacity), Number(remote?.totalSeats ?? Infinity));
  const booked = Math.max(Number(entry?.bookedSeats ?? pkg?.booked ?? 0),
    Number(pkg?.reservations?.[date] ?? 0), Number(pkg?.serverDepartures?.[date]?.bookedSeats ?? 0));
  const seats = Math.max(0, capacity - booked);
  const count = Number(travellers);
  const base = price * (fixed ? 1 : count);
  let error = "";
  if (!pkg || pkg.status !== "Published") error = "Select a published package.";
  else if (!days.length) error = "No departures are scheduled. Add a date in Availability Calendar.";
  else if (!isValidKey(date) || date < todayKey() || !days.includes(date)) error = "Select an upcoming departure for this package.";
  else if (blocked.includes(date) || [entry, remote].some((day) => /blocked|closed|cancel|unavailable|sold.?out|full/i.test(day?.status))) error = "This departure is unavailable.";
  else if ((entry?.bookingDeadline || pkg.bookingDeadline || pkg.lastBookingDate || date) < todayKey()) error = "The booking deadline has passed.";
  else if (!Number.isSafeInteger(count) || count < 1 || count < Number(pkg.minGroupSize || 1) ||
      (Number(pkg.maxGroupSize) > 0 && count > Number(pkg.maxGroupSize))) error = "Check the package group size and enter a valid traveller count.";
  else if (!Number.isSafeInteger(capacity) || !Number.isSafeInteger(booked) || booked < 0 || count > seats) {
    error = Number.isFinite(seats) ? `Only ${seats} ${seats === 1 ? "seat is" : "seats are"} available for this date.` : "Seat availability is unknown.";
  } else if (!price || !Number.isSafeInteger(base)) error = "A valid departure price is required.";
  return { days, included, fixed, error, seats, price: price == null ? null : price / 100,
    base: Number.isSafeInteger(base) && base > 0 ? base / 100 : 0 };
}
