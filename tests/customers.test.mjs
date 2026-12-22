import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

// Run with node --test tests/customers.test.mjs. Use the app's resolver for
// JSX-free modules with Vite environment flags and extensionless imports.
const vite = await createServer({
  configFile: false,
  define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify("http://localhost:5000/api/v1") },
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
after(() => vite.close());
const { buildCustomers, linkedHistory, contactLinks } = await vite.ssrLoadModule("/src/data/customers.js");
const { customerDemo } = await vite.ssrLoadModule("/src/data/customerDemo.js");
const { readVendorPages, initialCustomers, loadCustomers } = await vite.ssrLoadModule("/src/services/vendorCustomersService.js");
const { recordId } = await vite.ssrLoadModule("/src/utils/vendorScope.js");
const { money } = await vite.ssrLoadModule("/src/data/customerPayments.js");
const { readEnquiries, writeEnquiry } = await vite.ssrLoadModule("/src/data/enquiries.js");
const { readQuotations, saveQuotation } = await vite.ssrLoadModule("/src/data/quotations.js");
const scope = { id: "V1", local: false };
const tour = {
  _id: "P1", title: "Island", status: "published", capacity: 6, pricePerPerson: 500,
  inclusions: ["hotels", "meals"], departures: { "2099-03-01": { totalSeats: 6, bookedSeats: 1 } },
};
const direct = {
  vendorId: "V1", _id: "B1", customerId: "C1", customerName: "Alex",
  createdAt: "2026-01-23", travelDate: "2027-03-14", totalAmount: 1000, status: "confirmed",
};
const converted = {
  ...direct, _id: "B2", enquiryId: "E1", quotationId: "Q1", createdAt: "2026-02-23",
};
const payment = { _id: "T1", booking: { _id: "B1" }, amount: 300, type: "advance", status: "captured" };
const balance = { _id: "T2", bookingId: "B1", amount: 700, type: "balance", status: "verified" };
const refund = { _id: "R1", bookingId: "B1", amount: 200, type: "refund", status: "completed" };
const customers = (bookings, payments = []) => buildCustomers({ scope, bookings, payments });

test("development samples cover the customer filters, linked histories and a completed refund", () => {
  const records = customerDemo(scope.id);
  const rows = buildCustomers({ scope, ...records });
  assert.equal(rows.length, 12);
  assert.equal(rows.filter((row) => row.type === "Repeat").length, 5);
  assert.equal(rows.filter((row) => row.hasPending).length, 5);
  assert.equal(rows.filter((row) => row.fullyPaid).length, 7);
  const first = rows[0];
  assert.equal(first.pending, 3600000);
  assert.ok(first.refund > 0);
  const history = linkedHistory(first, { scope, ...records });
  assert.equal(history.enquiries[0].id, "DEMO-E101");
  assert.equal(history.quotations[0].id, "DEMO-Q101");
  assert.equal(history.reviews[0].booking, "DEMO-B201");
  assert.deepEqual(buildCustomers({ scope: { id: "V2" }, ...records }), []);
});

test("only confirmed bookings establish accounts, even for accepted quotations", () => {
  for (const status of ["inquiry", "pending", "accepted", "cancelled", "converted"]) {
    assert.equal(customers([{ ...converted, status }]).length, 0);
  }
  assert.equal(customers([direct])[0].type, "New");
  assert.equal(customers([converted])[0].type, "New");
  const result = customers([direct, converted, { ...converted }, { ...direct, _id: "B3", customerId: "C2" }]);
  assert.equal(result.length, 2);
  assert.equal(result[0].type, "Repeat");
  assert.equal(result[0].bookings, 2);
  assert.equal(result[0].since, "2026-01-23");
  assert.equal(result[0].last, "2026-02-23");
});

test("completed bookings qualify, historical cancellations stay visible and have no pending amount", () => {
  const cancelled = { ...converted, status: "cancelled" };
  const [customer] = customers([{ ...direct, status: "completed" }, cancelled], [payment]);
  assert.equal(customer.type, "New");
  assert.deepEqual(customer.history.map((row) => row.trip), ["Cancelled", "Completed"]);
  assert.equal(customer.amount, 100000);
  assert.equal(customer.pending, 70000);
  const [former] = customers([{ ...cancelled, confirmedAt: "2026-02-22" }]);
  assert.equal(former.fullyPaid, false);
  assert.equal(former.pending, 0);
});

test("only verified receipts count, including advances and final balances", () => {
  const [partial] = customers([{ ...direct, payments: [payment], paidAmount: 300, vendor_earning: 900 }], [
    payment, payment, { ...balance, verified: false }, { ...balance, _id: "P", type: "payout" },
    { ...balance, _id: "F", status: "failed" }, { ...refund, status: "pending" },
  ]);
  assert.equal(partial.paid, 30000);
  assert.equal(partial.pending, 70000);
  assert.equal(partial.transactions.length, 4);
  const [full] = customers([direct], [payment, balance]);
  assert.equal(full.paid, 100000);
  assert.equal(full.pending, 0);
  assert.equal(full.fullyPaid, true);
});

test("refund ledger and aggregate duplicates are reconciled without reopening debt", () => {
  const [partial] = customers([{ ...direct, refundedAmount: 200, refunds: [refund] }], [
    { ...payment, refundedAmount: 200 }, balance, refund, refund,
  ]);
  assert.equal(partial.refund, 20000);
  assert.equal(partial.paid, 80000);
  assert.equal(partial.amount, 80000);
  assert.equal(partial.pending, 0);
  assert.equal(partial.transactions.length, 3);
  const [full] = customers([direct], [payment, balance, { ...refund, amount: 1000 }]);
  assert.equal(full.paid, 0);
  assert.equal(full.pending, 0);
  assert.equal(full.fullyPaid, false);
});

test("do not transfer credit across bookings or mistake earnings for customer payments", () => {
  const [account] = customers([direct, { ...converted, netAmount: 1000, commission: 50 }], [{ ...payment, amount: 2000 }]);
  assert.equal(account.pending, 100000);
  assert.equal(account.fullyPaid, false);
});

test("account IDs, contacts, invalid amounts and invalid dates are handled safely", () => {
  for (const id of ["", "..", "%2f", "undefined", null, {}, "a/b"]) assert.equal(recordId(id), "");
  assert.equal(customers([{ ...direct, customerId: undefined }]).length, 0);
  const [missing] = customers([{
    ...direct, totalAmount: "invalid", createdAt: "2026-02-31", customerName: null,
    travellers: [{ name: "Do not use this traveller", email: "test@example.org" }],
  }]);
  assert.equal(missing.name, "");
  assert.equal(missing.last, null);
  assert.equal(missing.pending, null);
  assert.equal(missing.fullyPaid, false);
  assert.deepEqual(contactLinks(missing), { call: null, email: null, whatsapp: null });
  const [decimal] = customers([{ ...direct, totalAmount: "200.15" }], [{ ...payment, amount: "200.14" }]);
  assert.equal(decimal.pending, 1);
  assert.equal(money(decimal.pending), "₹0.01");
  assert.equal(customers([direct], null)[0].pending, null);
});

test("scope each join to the current vendor, ignoring same names and conflicting accounts", () => {
  const [customer, foreign] = customers([
    direct, converted, { ...direct, _id: "X", vendorId: "V2", customerId: "C3" },
  ], [payment, { ...balance, vendor: "V2" }, { ...balance, customerId: "C3" }]);
  assert.equal(foreign, undefined);
  assert.equal(customer.pending, 170000);
  const rows = linkedHistory(customer, {
    scope,
    enquiries: [
      { id: "E1", vendorId: "V1" }, { id: "E2", vendorId: "V1", customer: "Alex" },
      { id: "E3", vendorId: "V2", customerId: "C1" }, { id: "E4", customerId: "C1" },
    ],
    quotations: [
      { id: "Q1", vendorId: "V1" }, { id: "Q2", vendorId: "V1", enquiryId: "E1" },
      { id: "Q3", vendorId: "V1", customerId: "C2", enquiryId: "E1" },
    ],
    reviews: [
      { _id: "A", booking: "B1", rating: 4, response: "Thank you" },
      { _id: "B", user: { _id: "C1" }, rating: 5 },
      { _id: "C", user: { _id: "C2" }, booking: "B1" },
      { _id: "D", vendorId: "V2", booking: "B1" },
    ],
  });
  assert.deepEqual(rows.enquiries.map((row) => row.id), ["E1"]);
  assert.deepEqual(rows.quotations.map((row) => row.id), ["Q1", "Q2"]);
  assert.deepEqual(rows.reviews.map((row) => row.id), ["A", "B"]);
  assert.equal(rows.reviews[0].response, "Thank you");
});

test("local data requires an explicit owner and uses saved departure overrides", () => {
  const result = buildCustomers({
    scope: { id: "local@example.org", local: true, email: "local@example.org" },
    bookings: [
      { ...direct, vendorId: undefined }, { ...converted, vendorId: "someone-else" },
      { bookingId: "B3", userId: "U1", vendorEmail: "local@example.org", pkgSlug: "island",
        status: "confirmed", total: 600, date: "2026-03-01", contact: { name: "Jo" }, paymentStatus: "paid" },
    ],
    tripStatuses: { "island-2026-03-01": "In Progress" },
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "Jo");
  assert.equal(result[0].history[0].trip, "In Progress");
  assert.equal(result[0].fullyPaid, true);
});

test("retrieve all server pages and reject malformed or repeated pages", async () => {
  const request = async ({ page }) => ({ data: { bookings: [page === 1 ? direct : converted], pagination: { totalPages: 2 } } });
  const rows = await readVendorPages(request, "bookings", () => true);
  assert.equal(customers(rows)[0].type, "Repeat");
  await assert.rejects(readVendorPages(async () => ({}), "bookings", () => true));
  await assert.rejects(readVendorPages(() => request({ page: 1 }), "bookings", () => true));
});

test("vendor-scoped sales reads and writes preserve another vendor's records with the same IDs", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ data: { tours: [tour], bookings: [] } });
  const local = new Map();
  const storage = {
    getItem: (key) => local.get(key) ?? null,
    setItem: (key, value) => local.set(key, value),
  };
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  globalThis.window = { localStorage: storage, sessionStorage: storage, dispatchEvent() {} };
  try {
    const vendorId = "current@example.org";
    local.set("safar2you.vendor.session", vendorId);
    local.set("safar2you.vendor.auth.persistent", JSON.stringify({ token: "fixture", vendor: { id: vendorId } }));
    const other = { vendorId: "other@example.org", id: "E1", customerId: "C1", packageId: "P1", customer: "Alex", status: "New" };
    const own = { ...other, vendorId };
    local.set("vendor_enquiries", JSON.stringify([other, own, { id: "NO-OWNER" }]));
    assert.deepEqual(readEnquiries().map((row) => row.id), ["E1"]);
    writeEnquiry({ ...own, status: "Contacted" });
    assert.deepEqual(JSON.parse(local.get("vendor_enquiries"))[0], other);
    const quote = {
      id: "Q1", status: "Draft", packageId: "P1", customer: "Alex", package: "Island",
      customerId: "C1", enquiryId: "E1", date: "2099-03-01", valid: "2099-02-15",
      travellers: 2, pricing: { base: 1000 },
    };
    const foreign = { ...quote, vendorId: other.vendorId };
    local.set("vendor_quotations", JSON.stringify([foreign, { ...quote, vendorId }]));
    const [draft] = readQuotations({ strict: true });
    assert.equal(draft.vendorId, vendorId);
    const saved = await saveQuotation({ ...draft, travellers: 3, pricing: { base: 1500 } });
    assert.deepEqual(JSON.parse(local.get("vendor_quotations"))[0], foreign);
    assert.equal(saved.travellers, 3);
    assert.equal(saved.enquiryId, "E1");
    await assert.rejects(saveQuotation(foreign));
    await assert.rejects(saveQuotation({ ...quote, id: undefined }), /active quotation/);
    const next = await saveQuotation({ ...quote, id: undefined, enquiryId: null });
    assert.equal(next.vendorId, vendorId);
    assert.equal(readQuotations({ strict: true }).length, 2);
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.window;
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

test("conflicting payment references, unverified totals, and pending refunds never change balances", () => {
  const [account] = customers([{
    ...direct, paidAmount: 1000, paymentStatus: "pending",
    payments: [{ ...balance, bookingId: "DIFFERENT" }], refundAmount: 100, refundStatus: "processing",
  }], [{ ...payment, booking: { _id: "B1", customerId: "C2" } }]);
  assert.equal(account.paid, 0);
  assert.equal(account.pending, 100000);
  assert.equal(account.refund, 0);
  assert.equal(account.transactions.length, 0);
  const [nested] = customers([direct], [{ ...payment, status: "partially_refunded", refunds: [refund] }, refund, balance]);
  assert.equal(nested.paid, 80000);
  assert.equal(nested.refund, 20000);
  assert.equal(nested.pending, 0);
});

test("a quotation link resolves its enquiry and a missing amount cannot hide other known debt", () => {
  const [customer] = customers([direct, { ...converted, enquiryId: undefined, totalAmount: null }]);
  assert.equal(customer.hasPending, true);
  assert.equal(customer.fullyPaid, false);
  assert.equal(customer.amount, null);
  const rows = linkedHistory(customer, { scope, enquiries: [{ id: "E1", vendorId: "V1" }],
    quotations: [{ id: "Q1", enquiryId: "E1", vendorId: "V1" }] });
  assert.equal(rows.enquiries[0].id, "E1");
});

test("bookings appear before slow payments and immediate navigation cannot reuse a different session's records", async () => {
  const originalFetch = globalThis.fetch;
  let session = { token: "fixture-one", vendor: { id: "V1" } };
  const storage = { getItem: (key) => key === "safar2you.vendor.auth.persistent" ? JSON.stringify(session) : null };
  globalThis.window = { localStorage: storage, sessionStorage: storage };
  const delayed = Promise.withResolvers();
  const seen = [];
  globalThis.fetch = async (url, options) => {
    assert.equal(options.headers.Authorization, "Bearer fixture-one");
    if (url.includes("/vendor/payments?")) return delayed.promise;
    assert.match(url, /\/vendor\/bookings\?/);
    return Response.json({ data: { bookings: [direct] } });
  };
  try {
    const load = loadCustomers(undefined, () => true, (snapshot) => seen.push(snapshot));
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(seen[0].customers[0].id, "C1");
    assert.equal(seen[0].pendingPayments, true);
    assert.equal(seen[0].customers[0].pending, null);
    delayed.resolve(Response.json({ data: { payments: [payment] } }));
    await load;
    assert.equal(initialCustomers().customers[0].paid, 30000);
    assert.equal(initialCustomers("C1").customer.pending, 70000);
    session = { token: "fixture-two", vendor: { id: "V2" } };
    assert.equal(initialCustomers().customers, undefined);
    assert.equal(initialCustomers("C1").customer, undefined);
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.window;
  }
});

const { deleteQuotation, calculatePrice, sendQuotation, recordQuotationResponse, validateQuotation } =
  await vite.ssrLoadModule("/src/data/quotations.js");
const { reconcileSales } = await vite.ssrLoadModule("/src/data/salesConversion.js");
const { recordContact } = await vite.ssrLoadModule("/src/data/enquiries.js");
const { loadVendorCatalog, saveBlockedDates, blockedDates, saveCalendarPackages } =
  await vite.ssrLoadModule("/src/services/vendorCatalog.js");
const { vendorTransitions, updateVendorBookingStatus } = await vite.ssrLoadModule("/src/services/vendorBookingsService.js");

const enquiry = {
  vendorId: "V1", id: "E1", customer: { id: "C1", name: "Alex", phone: "9876543210" },
  package: { id: "P1", title: "Island" }, travelDate: "2099-03-01", travellers: 2, status: "New",
};
const draft = {
  enquiryId: "E1", customerId: "C1", packageId: "P1", date: "2099-03-01", valid: "2099-02-15",
  travellers: 2, pricing: { base: 1000, transport: "10.10", discount: 10, tax: 5 },
};
function salesFixture(t) {
  const local = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const storage = {
    getItem: (key) => local.get(key) ?? null,
    setItem: (key, value) => local.set(key, value),
  };
  const originalFetch = globalThis.fetch;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  globalThis.window = { localStorage: storage, sessionStorage: storage, dispatchEvent() {} };
  local.set("safar2you.vendor.auth.persistent", JSON.stringify({ token: "fixture", vendor: { id: "V1" } }));
  local.set("vendor_enquiries", JSON.stringify([enquiry, { ...enquiry, vendorId: "V2" }]));
  const bookings = [];
  const tours = [{ ...tour, vendorId: "V1" }, { ...tour, _id: "P2", vendorId: "V2" }];
  globalThis.fetch = async (url, options) => {
    if (url.includes("/vendor/bookings?")) return Response.json({ data: { bookings } });
    assert.match(url, /\/vendor\/tours\?/);
    assert.equal(options.method, "GET");
    return Response.json({ data: { tours } });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    delete globalThis.window;
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  return { local, tours, bookings };
}

test("existing website-shaped record populates enquiry and preserves immutable fields, remarks and contact history", (t) => {
  const { local } = salesFixture(t);
  const [row] = readEnquiries();
  assert.deepEqual([row.customerId, row.customer, row.packageId, row.mobile], ["C1", "Alex", "P1", "9876543210"]);
  for (const patch of [{ status: "Follow-up" }, { follow: "2020-01-01" }, { follow: "2099-02-31" },
    { id: "MISSING" }, { status: "Converted" }, { vendorId: "V2" }]) {
    assert.throws(() => writeEnquiry({ id: "E1", ...patch }));
  }
  writeEnquiry({ id: "E1", status: "Follow-up", follow: "2099-01-02", remarks: "Call again", customerId: "C2" });
  recordContact("E1", "WhatsApp");
  recordContact("E1", "Call");
  const [next] = writeEnquiry({ id: "E1", status: "Not Interested" });
  assert.equal(next.follow, "");
  assert.equal(next.customerId, "C1");
  assert.equal(next.statusHistory.length, 2);
  assert.equal(next.remarksHistory.length, 1);
  assert.equal(next.communicationHistory.length, 2);
  assert.equal(next.followUpHistory.length, 2);
  assert.equal(JSON.parse(local.get("vendor_enquiries"))[1].status, "New");
});

test("calendar blocks, seat changes, package ownership, published status, inclusions and prices are checked again at save", async (t) => {
  const { tours, local, bookings } = salesFixture(t);
  assert.deepEqual((await loadVendorCatalog()).map((row) => row.id), ["P1"]);
  await assert.rejects(saveQuotation({ ...draft, packageId: "P2" }));
  saveBlockedDates([draft.date]);
  assert.deepEqual(blockedDates({ id: "V2" }), []);
  await assert.rejects(saveQuotation(draft), /unavailable/);
  saveBlockedDates([]);
  tours[0].status = "draft";
  await assert.rejects(saveQuotation(draft), /published/);
  tours[0].status = "published";
  tours[0].pricePerPerson = 510;
  await assert.rejects(saveQuotation(draft), /price changed/);
  saveCalendarPackages([{ id: "P1", departures: { [draft.date]: { totalSeats: 3, bookedSeats: 2, adultPrice: 500 } } }]);
  await assert.rejects(saveQuotation(draft), /Only 1 seat/);
  saveCalendarPackages([{ id: "P1", departures: { [draft.date]: { totalSeats: 3, bookedSeats: 1, adultPrice: 500 } } }]);
  bookings.push({ ...direct, travelDate: draft.date, packageId: "P1", travelers: 2 });
  await assert.rejects(saveQuotation(draft), /Only 1 seat/);
  bookings[0].status = "cancelled";
  bookings.push({ ...direct, vendorId: "V2", travelDate: draft.date, packageId: "P1", travelers: 2 });
  const before = local.get("tour_vendor_packages_v1");
  const quote = await saveQuotation(draft);
  assert.equal(quote.customer, "Alex");
  assert.equal(quote.amount, 1050.11);
  assert.equal(local.get("tour_vendor_packages_v1"), before);
  assert.equal(local.has("tour_bookings"), false);
  await assert.rejects(saveQuotation(draft), /active quotation/);
  deleteQuotation(quote.id);
  assert.equal(readQuotations().length, 0);
});

test("invalid financial inputs, group sizes and dates are rejected", () => {
  const pkg = { ...tour, status: "Published" };
  const data = { ...draft, customer: "Alex", mobile: "9876543210" };
  const validate = (change, pricing) => validateQuotation({ ...data, ...change, pricing: { ...draft.pricing, ...pricing } }, "Sent", pkg);
  for (const value of [{ travellers: -1 }, { travellers: 1.1 }, { travellers: 6 }, { date: "2020-01-01" },
    { date: "2099-04-01" }, { valid: "2021-01-01" }, { valid: "2099-03-02" }, { mobile: "bad" }]) {
    assert.throws(() => validate(value));
  }
  for (const pricing of [{ discount: 9999 }, { tax: 105 }, { food: 1 }, { hotel: 1 }, { transport: -1 },
    { sightseeing: "NaN" }, { tax: "1.234" }, { base: 0 }]) assert.throws(() => validate({}, pricing));
  assert.equal(calculatePrice({ base: 1, tax: 0.5 }).amount, 1.01);
});

test("direct quotation transitions, rejection, expiry history and stale draft controls", async (t) => {
  const { local } = salesFixture(t);
  const data = { ...draft, enquiryId: null, customerId: null, customer: "Direct", mobile: "9876543210" };
  await assert.rejects(saveQuotation(data, "Accepted"));
  const first = await saveQuotation(data);
  assert.throws(() => recordQuotationResponse(first.id, "Accepted"));
  const sent = await sendQuotation(first.id);
  assert.equal(sent.enquiryId, null);
  assert.equal(sent.status, "Sent");
  await assert.rejects(saveQuotation(first));
  assert.throws(() => deleteQuotation(sent.id));
  const rejected = recordQuotationResponse(first.id, "Rejected");
  assert.deepEqual(rejected.statusHistory.map((entry) => entry.to), ["Draft", "Sent", "Rejected"]);
  assert.throws(() => recordQuotationResponse(sent.id, "Accepted"));
  const second = await saveQuotation(data, "Sent");
  local.set("vendor_quotations", JSON.stringify([{ ...second, valid: "2022-02-02" }, rejected]));
  assert.equal(readQuotations()[0].status, "Expired");
  assert.equal(readQuotations()[0].statusHistory.length, 2);
  assert.throws(() => recordQuotationResponse(second.id, "Accepted"));
});

test("only verified, sufficiently paid confirmed bookings convert the exact linked sale, once", async (t) => {
  const { local } = salesFixture(t);
  writeEnquiry({ id: "E1", status: "Follow-up", follow: "2099-01-02" });
  const quote = await saveQuotation(draft, "Sent");
  const booking = { ...direct, packageId: "P1", quotationId: quote.id, requiredAdvanceAmount: 300 };
  const sync = (patch = {}, receipt = payment) => reconcileSales(scope, customers([{ ...booking, ...patch }], [receipt]));
  sync();
  assert.equal(readQuotations()[0].status, "Sent");
  recordQuotationResponse(quote.id, "Accepted");
  assert.equal(readEnquiries()[0].status, "Follow-up");
  await assert.rejects(saveQuotation(quote));
  await assert.rejects(saveQuotation(draft), /active quotation/);
  for (const patch of [{ status: "pending" }, { status: "inquiry" }, { vendorId: "V2" }, { customerId: "C2" },
    { paidAmount: 500, paymentStatus: "pending" }, { packageId: "P2" }, { enquiryId: "E2" }, { status: "cancelled" }, { paymentVerified: false }]) sync(patch);
  sync({ paymentStatus: "paid", paidAmount: 1000 }, { ...payment, booking: "unrelated" });
  for (const patch of [{ status: "pending" }, { verified: false }, { amount: 299 }, { type: "payout" }, { vendorId: "V2" }]) {
    sync({}, { ...payment, ...patch });
  }
  assert.equal(readQuotations()[0].status, "Accepted");
  assert.equal(readEnquiries()[0].status, "Follow-up");
  sync();
  sync();
  sync({ _id: "B2" }, { ...payment, booking: "B2" });
  const [convertedQuote] = readQuotations();
  const [convertedRequest] = readEnquiries();
  for (const row of [convertedQuote, convertedRequest]) {
    assert.equal(row.status, "Converted");
    assert.equal(row.bookingId, "B1");
    assert.equal(row.statusHistory.filter((entry) => entry.to === "Converted").length, 1);
  }
  assert.equal(convertedRequest.follow, "");
  assert.equal(JSON.parse(local.get("vendor_enquiries"))[1].status, "New");
  assert.throws(() => writeEnquiry({ id: "E1", status: "Contacted" }));
  assert.throws(() => deleteQuotation(quote.id));
  await assert.rejects(saveQuotation(draft), /closed/);
});

test("vendor booking controls cannot confirm, reopen or bypass approval", async () => {
  assert.deepEqual(vendorTransitions("inquiry"), ["cancelled"]);
  assert.deepEqual(vendorTransitions("confirmed"), ["completed", "cancelled"]);
  assert.deepEqual(vendorTransitions("completed"), []);
  await assert.rejects(updateVendorBookingStatus("B1", "confirmed", "pending"));
  await assert.rejects(updateVendorBookingStatus("B1", "completed", "inquiry"));
  await assert.rejects(updateVendorBookingStatus("B1", "pending", "cancelled"));
});

test("confirmed status cannot override an explicit failed verification or create duplicate booking aliases", () => {
  assert.deepEqual(customers([{ ...direct, paymentVerified: false }]), []);
  assert.deepEqual(customers([{ ...direct, paymentVerificationStatus: "pending" }]), []);
  const [customer] = customers([
    { ...direct, _id: "internal", bookingId: "B1", travellers: [{ name: "Passenger" }] }, direct,
    { ...direct, _id: "wrong-package", package: { vendorId: "V2" } },
  ], [payment]);
  assert.equal(customer.bookings, 1);
  assert.equal(customer.paid, 30000);
  assert.equal(customer.name, "Alex");
  assert.deepEqual(customer.history[0].travellerNames, ["Passenger"]);
});

test("saved booking, calendar and trip overrides are isolated across vendor changes", async (t) => {
  const { local } = salesFixture(t);
  const { getBookings, saveBooking, updateBooking } = await vite.ssrLoadModule("/src/utils/bookingStorage.js");
  const { saveTripStatus, readTripStatuses } = await vite.ssrLoadModule("/src/utils/tripData.js");
  local.set("tour_bookings", JSON.stringify([{ ...direct, vendorId: "V2" }, { ...direct, vendorId: undefined }]));
  saveBooking(direct);
  saveBooking(direct);
  assert.equal(getBookings().length, 1);
  assert.throws(() => updateBooking("B1", { vendorId: "V2" }));
  saveTripStatus("P1-2099-03-01", "Completed");
  assert.equal(readTripStatuses()["P1-2099-03-01"], "Completed");
  saveBlockedDates([draft.date]);
  local.set("safar2you.vendor.auth.persistent", JSON.stringify({ token: "other", vendor: { id: "V2" } }));
  assert.deepEqual(readTripStatuses(), {});
  assert.deepEqual(blockedDates(), []);
  assert.deepEqual(getBookings(), [{ ...direct, vendorId: "V2" }]);
  assert.throws(() => saveBooking(direct));
});
