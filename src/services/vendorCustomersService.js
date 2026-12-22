import { addDays, todayKey } from "../utils/dateUtils";
import { adaptBooking, adaptPackage, adaptReview } from "./reportsAdapters";
import { loadVendorCatalog } from "./vendorCatalog";
import { reconcileSales } from "../data/salesConversion";
import { buildCustomers, linkedHistory } from "../data/customers";
import { customerDemo } from "../data/customerDemo";
import { readEnquiries } from "../data/enquiries";
import { readQuotations } from "../data/quotations";
import { getBookings } from "../utils/bookingStorage";
import { readTripStatuses } from "../utils/tripData";
import { getVendorToken } from "../utils/vendorAuthStorage";
import { currentVendorScope, belongsToVendor, packageIdOf } from "../utils/vendorScope";
import { listVendorBookings } from "./vendorBookingsService";
import { listVendorPayments } from "./vendorFinanceService";
import { listVendorReviews } from "./vendorReviewsService";

import { readVendorPages } from "./vendorPages";
export { readVendorPages };

// Reuse the same in-memory result on list/detail navigation. Never write
// customer data to storage or reuse it after the authenticated session changes.
let recent;

function hasRecent(scope) {
  return recent && recent.token === getVendorToken() && recent.scope.id === scope.id && Date.now() < recent.expires;
}

function view(snapshot, id) {
  const { customers, scope, reviews, pendingPayments } = snapshot;
  const issues = { ...snapshot.issues };
  if (!id) return { customers, issues, pendingPayments };
  const customer = customers.find((entry) => entry.id === id);
  if (!customer) return { issues };
  const enquiries = snapshot.enquiries ?? readEnquiries();
  const quotations = snapshot.quotations ?? readQuotations();
  if (!enquiries) issues.enquiries = "Unable to read saved enquiries.";
  if (!quotations) issues.quotations = "Unable to read saved quotations.";
  const history = linkedHistory(customer, { scope, enquiries, quotations, reviews });
  return {
    customer: { ...customer, ...history }, issues, pendingPayments,
    pendingReviews: !scope.local && reviews === undefined,
  };
}

export function initialCustomers(id, demo = false) {
  const scope = currentVendorScope();
  if (!scope) return { error: true };
  if (demo) {
    const records = customerDemo(scope.id);
    if (!records) return { error: true };
    const customers = buildCustomers({ scope, bookings: records.bookings });
    return view({ scope, customers, ...records }, id);
  }
  if (scope.local) {
    const issues = {};
    let tripStatuses;
    try {
      tripStatuses = readTripStatuses();
    } catch {
      issues.trips = "Saved trip statuses are unavailable. Dates are used where possible.";
    }
    if (id) issues.reviews = "Reviews are unavailable in local mode.";
    try {
      const customers = buildCustomers({ scope, bookings: getBookings(), tripStatuses });
      return view({ customers, scope, issues }, id);
    } catch {
      return { error: true };
    }
  }
  if (hasRecent(scope)) {
    const data = view(recent, id);
    if (!id || data.customer) return data;
  }
  return { loading: true };
}

export async function loadCustomers(id, active, publish) {
  const scope = currentVendorScope();
  if (!scope) return;
  if (scope.local) {
    const data = initialCustomers();
    if (active() && data.customers) {
      try {
        reconcileSales(scope, data.customers);
      } catch {
        publish({ ...initialCustomers(id), issues: { sales: "Unable to update saved sales." } });
        return;
      }
    }
    if (active()) publish(initialCustomers(id));
    return;
  }
  const token = getVendorToken();
  const current = () => {
    if (!active()) return false;
    if (token !== getVendorToken() || currentVendorScope()?.id !== scope.id) {
      throw new Error("Vendor session changed.");
    }
    return true;
  };
  const issues = {};
  let tripStatuses;
  try {
    tripStatuses = readTripStatuses();
  } catch {
    issues.trips = "Saved trip statuses are unavailable. Dates are used where possible.";
  }
  const optional = (request, key) => readVendorPages(request, key, current).catch(() => {
    issues[key] = `Unable to load ${key}.`;
    return null;
  });

  // Render confirmed accounts as soon as bookings arrive. Slow optional
  // services must not delay the list or turn unknown balances into zeroes.
  let payments, reviews;
  const paymentRequest = optional(listVendorPayments, "payments").then((rows) => { payments = rows; });
  const reviewRequest = id && optional(listVendorReviews, "reviews").then((rows) => { reviews = rows; });
  try {
    const bookings = await readVendorPages(listVendorBookings, "bookings", current);
    if (!current()) return;
    if (payments === undefined && !hasRecent(scope)) {
      const customers = buildCustomers({ scope, bookings, tripStatuses, payments: null });
      recent = { scope, token, customers, reviews, issues, pendingPayments: true, expires: Date.now() + 60000 };
      publish(view(recent, id));
    }
    await paymentRequest;
    if (!current()) return;
    const customers = buildCustomers({ scope, bookings, payments, tripStatuses });
    if (payments) {
      try {
        reconcileSales(scope, customers);
      } catch {
        issues.sales = "Unable to update saved sales.";
      }
    }
    const snapshot = { scope, token, customers, reviews, issues, expires: Date.now() + 60000 };
    recent = snapshot;
    publish(view(snapshot, id));
    if (id && reviews === undefined) {
      await reviewRequest;
      if (current()) {
        snapshot.reviews = reviews;
        publish(view(snapshot, id));
      }
    }
  } catch {
    if (active()) {
      recent = undefined;
      publish({ error: true });
    }
  }
}

// Reuse the customer cohort for the date-filtered Customer Insights report.
// Pass only the opaque account key and report fields to the report/export layer.
export async function loadCustomerInsights(active) {
  const scope = currentVendorScope();
  const current = () => active() && currentVendorScope()?.id === scope?.id;
  let snapshot;
  const [, packages, feedback] = await Promise.all([
    loadCustomers(undefined, current, (data) => { snapshot = data; }),
    loadVendorCatalog().catch(() => []),
    scope?.local ? null : readVendorPages(listVendorReviews, "reviews", current).catch(() => null),
  ]);
  if (!current() || !snapshot?.customers) throw new Error("Unable to load vendor customer insights.");
  const bookings = snapshot.customers.flatMap((customer) => customer.history.map((row) => adaptBooking({
    id: row.id, customerId: customer.id, packageId: row.packageId || null, packageName: row.packageName,
    bookingDate: row.date, travelDate: row.travel, travellers: row.travellers, status: row.status,
    amount: row.amount == null ? null : row.amount / 100,
    paymentStatus: !row.eligible || row.pending == null ? null : row.pending === 0 ? "paid" : row.paid > 0 ? "partial" : "unpaid",
    refunded_amount: row.refund == null ? null : row.refund / 100,
  })));
  const reviews = (feedback || []).filter((row) => belongsToVendor(row, scope, true) &&
    [row.tour, row.package, row.booking].every((item) => !item || belongsToVendor(item, scope, true)))
    .map((row) => adaptReview({ ...row, packageId: packageIdOf(row) || null }));
  const today = todayKey();
  return {
    bookings, trips: bookings,
    upcoming: bookings.filter((row) => row.travelDate >= today && row.travelDate <= addDays(today, 90)),
    packages: packages.map(adaptPackage), payouts: [], reviews, isDemoData: false,
    availability: { payouts: false, reviews: Boolean(feedback) },
  };
}
