import { adaptBooking, adaptReview, normalizeBookingStatus } from "../services/reportsAdapters";
import { isValidKey, toDateKey, todayKey } from "../utils/dateUtils";
import { getStatusForDate, TRIP_STATUSES } from "../utils/tripData";
import { belongsToVendor, bookingIdOf, customerIdOf, packageIdOf, recordId, ownedBooking } from "../utils/vendorScope";
import { bookingFinances, displayLabel, paise, paymentBookingId } from "./customerPayments";

const text = (value) => typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
const byDate = (a, b) => (b.date || "").localeCompare(a.date || "");
const validDate = (value) => isValidKey(text(value).slice(0, 10)) ? toDateKey(value) : null;

export function contactLinks({ mobile, email }) {
  mobile = text(mobile);
  email = text(email);
  const digits = /^\+?[\d ()-]+$/.test(mobile) ? mobile.replace(/\D/g, "") : "";
  const valid = digits.length >= 7 && digits.length <= 15;
  const whatsapp = digits.length === 10 ? `91${digits}` : digits;
  return {
    call: valid ? `tel:${mobile.startsWith("+") ? "+" : ""}${digits}` : null,
    whatsapp: valid && whatsapp.length > 10 ? `https://wa.me/${whatsapp}` : null,
    email: /^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(email) ? `mailto:${email}` : null,
  };
}

function accountFields(row) {
  const account = [row.customer, row.customerId, row.user, row.userId].find((v) => v && typeof v === "object") || {};
  const contact = row.contact || {};
  const address = account.address ?? row.customerAddress ?? contact.address;
  return {
    name: text(account.fullName) || text(account.name) || text(row.customerName) ||
      text(row.customer) || text(contact.fullName) || text(contact.name),
    mobile: text(account.mobileNumber ?? account.mobile ?? account.phone) ||
      text(row.customerPhone ?? row.customerMobile ?? row.phone ?? row.mobile) ||
      [text(contact.code), text(contact.mobile ?? contact.phone)].filter(Boolean).join(" "),
    email: text(account.email) || text(row.customerEmail ?? row.email) || text(contact.email),
    address: text(address?.line1 ?? address?.street ?? address),
    city: text(account.city ?? address?.city ?? contact.city),
    state: text(account.state ?? address?.state ?? contact.state),
    country: text(account.country ?? address?.country ?? contact.country),
  };
}

function tripStatus(row, status, travel, overrides) {
  if (status === "cancelled") return "Cancelled";
  if (status === "completed") return "Completed";
  if (status !== "confirmed") return "";
  const explicit = displayLabel(row.tripStatus ?? row.trip?.status);
  if (TRIP_STATUSES.includes(explicit)) return explicit;
  const tripId = recordId(row.tripId ?? row.trip) || `${row.pkgSlug || packageIdOf(row)}-${travel}`;
  if (TRIP_STATUSES.includes(overrides[tripId])) return overrides[tripId];
  if (!travel) return "";
  const today = todayKey();
  if (travel <= today && validDate(row.returnDate) >= today) return "In Progress";
  return getStatusForDate(travel, tripId, overrides);
}

function bookingRecord(row, id, payments, scope, overrides) {
  const base = adaptBooking(row);
  const rawStatus = text(row.status ?? row.bookingStatus ?? row.booking_status).toLowerCase();
  const status = normalizeBookingStatus(rawStatus);
  const active = rawStatus === "confirmed" || rawStatus === "completed";
  const wasConfirmed = active || (status === "cancelled" && Boolean(
    validDate(row.confirmedAt) || (Array.isArray(row.statusHistory) &&
      row.statusHistory.some((entry) => [entry?.from, entry?.to, entry?.status, entry].some((value) => text(value).toLowerCase() === "confirmed"))),
  ));
  const travel = validDate(row.travelDate ?? row.departureDate ?? base.travelDate);
  const guests = [row.travellers, row.travelers, row.travellerDetails].find(Array.isArray) || [];
  const travellerNames = guests.map((guest) => text(guest?.fullName ?? guest?.name ?? guest)).filter(Boolean);
  const travellers = guests.length || Number(row.travelers ?? row.numberOfTravellers ?? base.travellers);
  return {
    id, wasConfirmed, travellerNames, packageId: packageIdOf(row), status: displayLabel(rawStatus),
    aliases: [id, recordId(row.bookingId ?? row.booking_id)].filter(Boolean),
    account: accountFields(row),
    date: validDate(row.createdAt ?? row.bookedOn ?? base.bookingDate),
    confirmedAt: validDate(row.confirmedAt),
    packageName: text(row.tour?.title ?? base.packageName ?? row.destination),
    travel, travellers: Number.isSafeInteger(travellers) && travellers > 0 ? travellers : null,
    trip: tripStatus(row, status, travel, overrides),
    enquiryId: recordId(row.enquiryId ?? row.enquiry),
    quotationId: recordId(row.quotationId ?? row.quotation),
    ...bookingFinances(row, payments, active, scope),
  };
}

function summarize(id, history) {
  history.sort(byDate);
  const confirmed = history.filter((row) => row.wasConfirmed);
  if (!confirmed.length) return null;
  const account = {};
  for (const row of history) {
    for (const [key, value] of Object.entries(row.account)) {
      if (!account[key]) account[key] = value;
    }
  }
  function total(key) {
    if (history.some((row) => row[key] == null)) return null;
    const sum = history.reduce((value, row) => value + row[key], 0);
    return Number.isSafeInteger(sum) ? sum : null;
  }
  const pending = total("pending");
  const transactions = history.flatMap((b) => b.transactions.map((row) => ({
    ...row, bookingId: b.id, key: `${b.id}/${row.key}`,
  }))).sort(byDate);
  return {
    id, ...account, history, transactions,
    type: confirmed.length === 1 ? "New" : "Repeat",
    bookings: history.length, last: history[0].date,
    since: confirmed.map((row) => row.confirmedAt || row.date).filter(Boolean).sort()[0],
    amount: total("charge"), paid: total("paid"), pending, refund: total("refund"),
    hasPending: history.some((row) => row.pending > 0),
    fullyPaid: pending === 0 && history.some((row) => row.eligible && row.charge > 0),
  };
}

export function buildCustomers({ scope, bookings, payments = [], tripStatuses = {} }) {
  const owned = new Map();
  const byReference = new Map();
  for (const row of bookings) {
    if (!ownedBooking(row, scope)) continue;
    const id = bookingIdOf(row);
    const customer = customerIdOf(row);
    // Reports accept "accepted" as confirmed. Quotation acceptance alone
    // cannot establish an account in the vendor booking lifecycle.
    const status = text(row.status ?? row.bookingStatus ?? row.booking_status).toLowerCase();
    if (status === "confirmed" && (row.paymentVerified === false ||
        ["rejected", "pending", "failed", "unverified"].includes(text(row.paymentVerificationStatus).toLowerCase()))) continue;
    if (!id || !customer || !["confirmed", "completed", "cancelled", "canceled"].includes(status)) continue;
    const alias = recordId(row.bookingId ?? row.booking_id);
    if (owned.has(id) || byReference.has(id) || (alias && byReference.has(alias))) continue;
    const entry = { row, id, customer, payments: [] };
    owned.set(id, entry);
    byReference.set(id, entry);
    if (alias) byReference.set(alias, entry);
  }
  for (const payment of payments || []) {
    const entry = byReference.get(paymentBookingId(payment));
    if (entry && belongsToVendor(payment, scope, !scope.local)) entry.payments.push(payment);
  }
  const groups = new Map();
  for (const entry of owned.values()) {
    const { row, id, customer } = entry;
    if (!groups.has(customer)) groups.set(customer, []);
    groups.get(customer).push(bookingRecord(row, id, payments ? entry.payments : null, scope, tripStatuses));
  }
  return Array.from(groups, ([id, history]) => summarize(id, history)).filter(Boolean)
    .sort((a, b) => (b.last || "").localeCompare(a.last || "") || a.id.localeCompare(b.id));
}

export function linkedHistory(customer, { scope, enquiries = [], quotations = [], reviews = [] }) {
  const bookings = new Map();
  const enquiryIds = new Set();
  const quotationIds = new Set();
  for (const booking of customer.history) {
    for (const id of booking.aliases) bookings.set(id, booking);
    if (booking.enquiryId) enquiryIds.add(booking.enquiryId);
    if (booking.quotationId) quotationIds.add(booking.quotationId);
  }
  function linked(row, direct, api = false) {
    if (!belongsToVendor(row, scope, api && !scope.local)) return false;
    if ((row.booking && !belongsToVendor(row.booking, scope, true)) ||
        (row.package && !belongsToVendor(row.package, scope, true)) ||
        (row.tour && !belongsToVendor(row.tour, scope, true))) return false;
    const account = customerIdOf(row);
    const booking = paymentBookingId(row);
    if ((account && account !== customer.id) || (booking && !bookings.has(booking))) return false;
    return Boolean(account || booking || direct);
  }
  function collect(rows, project) {
    const unique = new Map();
    for (const row of rows || []) {
      const item = project(row);
      if (item?.id) unique.set(item.id, item);
    }
    return [...unique.values()].sort(byDate);
  }
  // A converted booking can carry only the quotation reference. Follow that
  // vendor-owned quotation back to the originating enquiry as well.
  for (const row of quotations || []) {
    const enquiry = recordId(row?.enquiryId ?? row?.enquiry);
    if (enquiry && linked(row, quotationIds.has(recordId(row.id)))) enquiryIds.add(enquiry);
  }
  const requests = collect(enquiries, (row) => {
    const id = recordId(row?.id);
    if (!id || !linked(row, enquiryIds.has(id))) return;
    enquiryIds.add(id);
    return { id, packageName: text(row.package), date: validDate(row.created),
      follow: validDate(row.follow), status: text(row.status) };
  });
  const quotes = collect(quotations, (row) => {
    const id = recordId(row?.id);
    const enquiry = recordId(row?.enquiryId ?? row?.enquiry);
    if (id === "new" || !linked(row, quotationIds.has(id) || enquiryIds.has(enquiry))) return;
    return { id, packageName: text(row.package), date: validDate(row.created),
      valid: validDate(row.valid), amount: paise(row.amount), status: text(row.status) };
  });
  const feedback = collect(reviews, (row) => {
    if (!linked(row, false, true) || (row.tour && !belongsToVendor(row.tour, scope, true))) return;
    const review = adaptReview(row);
    const booking = paymentBookingId(row);
    return { id: recordId(review.id), rating: review.rating, date: review.date,
      booking, packageName: text(row.tour?.title ?? row.packageName ?? bookings.get(booking)?.packageName),
      comment: text(review.comment), response: text(row.response?.text ?? row.response ?? row.reply) };
  });
  return { enquiries: requests, quotations: quotes, reviews: feedback };
}
