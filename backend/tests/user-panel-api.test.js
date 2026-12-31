const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

process.env.JWT_SECRET = "isolated-user-panel-test-secret";
process.env.NODE_ENV = "test";
process.env.RAZORPAY_KEY_ID = "rzp_test_mockKeyId";
process.env.RAZORPAY_KEY_SECRET = "mock-razorpay-secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "mock-webhook-secret";

const User = require("../src/models/User");
const TravelPackage = require("../src/models/TravelPackage");
const UserBooking = require("../src/models/UserBooking");
const UserReview = require("../src/models/UserReview");
const UserPayment = require("../src/models/UserPayment");
const UserRefund = require("../src/models/UserRefund");
const UserPaymentWebhookEvent = require("../src/models/UserPaymentWebhookEvent");
const app = require("../src/app");
const originalFetch = global.fetch;

class FakeQuery {
  constructor(value) { this.value = value; }
  select() { return this; }
  sort() { return this; }
  skip() { return this; }
  limit() { return this; }
  populate() { return this; }
  lean() { return Promise.resolve(this.value); }
  then(resolve, reject) { return Promise.resolve(this.value).then(resolve, reject); }
}

const objectId = () => new mongoose.Types.ObjectId();
const userId = objectId();
const packageId = objectId();
const pendingBookingId = objectId();
const completedBookingId = objectId();
const payableBookingId = objectId();
const testUser = { _id: userId, fullName: "API Test User", mobileNumber: "9876543210", role: "user", isActive: true };
const futureStart = "2999-01-01";
const futureEnd = "2999-01-05";
const testPackage = {
  _id: packageId,
  vendorId: objectId(),
  title: "API Test Tour",
  destination: "Manali",
  description: "Test-only package fixture",
  duration: { days: 5, nights: 4 },
  pricePerPerson: 2500,
  currency: "INR",
  itinerary: [{ day: 1, title: "Arrival", description: "Check in" }],
  inclusions: ["Hotel"],
  images: [],
  travelDates: [{ startDate: futureStart, endDate: futureEnd, capacity: 20, availableSeats: 20 }],
  bookingMode: "instant",
};

const makeBooking = (id, values = {}) => ({
  _id: id,
  userId,
  packageId,
  vendorId: testPackage.vendorId,
  packageSnapshot: { title: testPackage.title, destination: testPackage.destination, startDate: futureStart, endDate: futureEnd, pricePerPerson: 2500, currency: "INR" },
  travelers: [{ fullName: "Traveler One", age: 30 }],
  totalTravelers: 1,
  totalAmount: 2500,
  bookingMode: "instant",
  status: "pending",
  tripStatus: "upcoming",
  paymentStatus: "pending",
  cancellation: { status: "not_requested", refundStatus: "not_requested" },
  save: async function save() { return this; },
  ...values,
});

const pendingBooking = makeBooking(pendingBookingId);
const completedBooking = makeBooking(completedBookingId, { status: "completed", tripStatus: "completed" });
const payableBooking = makeBooking(payableBookingId, { status: "pending" });
const originalMethods = new Map();
const saveMethod = (model, name, replacement) => {
  const key = `${model.modelName}.${name}`;
  if (!originalMethods.has(key)) originalMethods.set(key, [model, name, model[name]]);
  model[name] = replacement;
};

let server;
let apiBase;
let authToken;
let loginFixture;
let registrationFixture;
let paymentFixture = null;
let refundFixture = null;
const webhookEventIds = new Set();
const originalUserSave = User.prototype.save;

before(async () => {
  loginFixture = { ...testUser, password: await bcrypt.hash("CorrectPass123", 4) };
  saveMethod(User, "findOne", (filter) => {
    if (filter?.mobileNumber === "9876543789" && !registrationFixture) return new FakeQuery(null);
    if (registrationFixture && filter?.mobileNumber === registrationFixture.mobileNumber) return new FakeQuery(registrationFixture);
    if (filter?.resetPasswordToken && filter.resetPasswordToken === registrationFixture?.resetPasswordToken) return new FakeQuery(registrationFixture);
    return new FakeQuery(filter?.mobileNumber === loginFixture.mobileNumber ? loginFixture : testUser);
  });
  User.prototype.save = async function saveTestUser() {
    registrationFixture ||= { _id: this._id || objectId() };
    Object.assign(registrationFixture, {
      _id: this._id || registrationFixture._id,
      fullName: this.fullName,
      mobileNumber: this.mobileNumber,
      role: this.role,
      isActive: this.isActive,
      isMobileVerified: this.isMobileVerified,
      otp: this.otp,
      otpExpiresAt: this.otpExpiresAt,
      otpSentAt: this.otpSentAt,
      otpAttempts: this.otpAttempts,
      otpVerifiedAt: this.otpVerifiedAt,
      password: this.password,
      resetPasswordToken: this.resetPasswordToken,
      resetPasswordExpires: this.resetPasswordExpires,
    });
    registrationFixture.save = async () => registrationFixture;
    return registrationFixture;
  };
  saveMethod(TravelPackage, "find", () => new FakeQuery([testPackage]));
  saveMethod(TravelPackage, "countDocuments", async () => 1);
  saveMethod(TravelPackage, "findOne", () => new FakeQuery(testPackage));
  saveMethod(TravelPackage, "findOneAndUpdate", async () => testPackage);
  saveMethod(TravelPackage, "updateOne", async () => ({ modifiedCount: 1 }));
  saveMethod(UserBooking, "create", async (data) => makeBooking(objectId(), data));
  saveMethod(UserBooking, "find", () => new FakeQuery([pendingBooking]));
  saveMethod(UserBooking, "countDocuments", async () => 1);
  saveMethod(UserBooking, "findOne", (filter) => {
    const id = String(filter?._id || "");
    if (id === String(completedBookingId)) return new FakeQuery(completedBooking);
    if (id === String(payableBookingId)) return new FakeQuery(payableBooking);
    return new FakeQuery(pendingBooking);
  });
  saveMethod(UserReview, "aggregate", async () => [{ averageRating: 5, reviewCount: 1 }]);
  saveMethod(UserReview, "find", () => new FakeQuery([{ rating: 5, comment: "Great", userId, createdAt: new Date() }]));
  saveMethod(UserReview, "findOne", () => new FakeQuery(null));
  saveMethod(UserReview, "create", async (data) => ({ _id: objectId(), ...data }));
  saveMethod(UserPayment, "findOne", (filter) => {
    if (!paymentFixture) return new FakeQuery(null);
    if (filter?.razorpayOrderId === paymentFixture.razorpayOrderId || filter?.bookingId) return new FakeQuery(paymentFixture);
    return new FakeQuery(null);
  });
  saveMethod(UserPayment, "create", async (data) => {
    paymentFixture = { _id: objectId(), status: "created", ...data, save: async function save() { return this; } };
    return paymentFixture;
  });
  saveMethod(UserPayment, "findById", async () => paymentFixture);
  saveMethod(UserRefund, "findOne", () => new FakeQuery(refundFixture));
  saveMethod(UserRefund, "create", async (data) => {
    refundFixture = { _id: objectId(), ...data, save: async function save() { return this; } };
    return refundFixture;
  });
  saveMethod(UserPaymentWebhookEvent, "create", async ({ eventId, eventType }) => {
    if (webhookEventIds.has(eventId)) {
      const error = new Error("Duplicate event");
      error.code = 11000;
      throw error;
    }
    webhookEventIds.add(eventId);
    return { eventId, eventType };
  });
  saveMethod(UserPaymentWebhookEvent, "deleteOne", async ({ eventId }) => {
    webhookEventIds.delete(eventId);
    return { deletedCount: 1 };
  });
  saveMethod(UserBooking, "findById", async () => payableBooking);
  global.fetch = async (url, options = {}) => {
    if (String(url).endsWith("/orders")) {
      const orderRequest = JSON.parse(options.body);
      return { ok: true, json: async () => ({ id: "order_mock_123", amount: orderRequest.amount, currency: orderRequest.currency, status: "created" }) };
    }
    if (String(url).endsWith("/payments/pay_mock_123")) {
      return { ok: true, json: async () => ({ id: "pay_mock_123", order_id: "order_mock_123", amount: 250000, currency: "INR", status: "captured", captured: true }) };
    }
    if (String(url).endsWith("/payments/pay_mock_123/refund")) {
      const refundRequest = JSON.parse(options.body);
      return { ok: true, json: async () => ({ id: "rfnd_mock_123", payment_id: "pay_mock_123", amount: refundRequest.amount, currency: "INR", status: "pending" }) };
    }
    throw new Error(`Unexpected provider request: ${url}`);
  };

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  apiBase = `http://127.0.0.1:${server.address().port}/api/v1/user`;
  authToken = jwt.sign({ id: String(userId) }, process.env.JWT_SECRET, { expiresIn: "5m" });
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  for (const [model, name, original] of originalMethods.values()) model[name] = original;
  User.prototype.save = originalUserSave;
  global.fetch = originalFetch;
});

const request = (path, options = {}) => originalFetch(`${apiBase}${path}`, {
  ...options,
  headers: {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.auth ? { Authorization: `Bearer ${authToken}` } : {}),
    ...options.headers,
  },
});

test("public package list supports filters and pagination", async () => {
  const response = await request("/packages?destination=Manali&minPrice=1000&maxPrice=3000&date=2999-01-01&travelers=2&page=1&limit=10");
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.data.items[0].title, "API Test Tour");
  assert.equal(body.data.pagination.total, 1);
});

test("package details return public tour information and review summary", async () => {
  const response = await request(`/packages/${packageId}`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.data.destination, "Manali");
  assert.equal(body.data.rating, 5);
  assert.equal(body.data.reviewCount, 1);
});

test("booking creation requires login and reserves against the backend price", async () => {
  const noAuth = await request("/bookings", { method: "POST", body: JSON.stringify({}) });
  assert.equal(noAuth.status, 401);

  const response = await request("/bookings", {
    method: "POST",
    auth: true,
    body: JSON.stringify({ packageId: String(packageId), travelDate: futureStart, travelers: [{ fullName: "A Traveler", age: 32 }, { fullName: "B Traveler", age: 28 }] }),
  });
  const body = await response.json();
  assert.equal(response.status, 201);
  assert.equal(body.data.totalTravelers, 2);
  assert.equal(body.data.totalAmount, 5000);
  assert.equal(body.data.bookingMode, "instant");
});

test("invalid travel dates are rejected before booking creation", async () => {
  const response = await request("/bookings", {
    method: "POST",
    auth: true,
    body: JSON.stringify({ packageId: String(packageId), travelDate: "01-01-2999", travelers: [{ fullName: "A Traveler", age: 32 }] }),
  });
  assert.equal(response.status, 400);
});

test("documented login flow returns a two-day JWT and rejects invalid credentials correctly", async () => {
  const validResponse = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ mobileNumber: loginFixture.mobileNumber, password: "CorrectPass123" }),
  });
  const validBody = await validResponse.json();
  assert.equal(validResponse.status, 200);
  assert.equal(validBody.data.tokenType, "Bearer");
  assert.equal(validBody.data.expiresIn, "2d");
  assert.equal(validBody.data.user.role, "user");

  const wrongPassword = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ mobileNumber: loginFixture.mobileNumber, password: "WrongPass123" }),
  });
  assert.equal(wrongPassword.status, 401);
  assert.equal((await wrongPassword.json()).message, "Invalid mobile number or password");

  const invalidMobile = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ mobileNumber: "12345", password: "CorrectPass123" }),
  });
  assert.equal(invalidMobile.status, 400);

  loginFixture.isActive = false;
  const inactive = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ mobileNumber: loginFixture.mobileNumber, password: "CorrectPass123" }),
  });
  assert.equal(inactive.status, 403);
  loginFixture.isActive = true;
});

test("production OTP returns a clear config error without SMS credentials and sends through Twilio when configured", async () => {
  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
    TWILIO_FROM_NUMBER: process.env.TWILIO_FROM_NUMBER,
    TWILIO_MESSAGING_SERVICE_SID: process.env.TWILIO_MESSAGING_SERVICE_SID,
  };
  const originalFetch = global.fetch;
  try {
    process.env.NODE_ENV = "production";
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_FROM_NUMBER;
    delete process.env.TWILIO_MESSAGING_SERVICE_SID;

    const missingConfig = await request("/auth/send-otp", {
      method: "POST",
      body: JSON.stringify({ fullName: "Flow Test User", mobileNumber: "9876543789" }),
    });
    assert.equal(missingConfig.status, 503);
    assert.equal((await missingConfig.json()).message, "SMS provider is not configured on the server");
    assert.equal(registrationFixture.otp, null);
    assert.equal(registrationFixture.otpExpiresAt, null);
    assert.equal(registrationFixture.otpSentAt, null);

    process.env.TWILIO_ACCOUNT_SID = "ACmock123";
    process.env.TWILIO_AUTH_TOKEN = "mock-token";
    process.env.TWILIO_FROM_NUMBER = "+15005550006";
    let sentRequest;
    global.fetch = async (url, options) => {
      sentRequest = { url, options };
      return { ok: true, status: 201 };
    };
    const delivered = await request("/auth/send-otp", {
      method: "POST",
      body: JSON.stringify({ fullName: "Flow Test User", mobileNumber: "9876543789" }),
    });
    assert.equal(delivered.status, 200);
    assert.equal((await delivered.json()).message, "OTP sent successfully. Valid for 5 minutes.");
    assert.match(sentRequest.url, /Accounts\/ACmock123\/Messages\.json$/);
    const sentForm = new URLSearchParams(sentRequest.options.body);
    assert.equal(sentForm.get("To"), "+919876543789");
    assert.equal(sentForm.get("From"), "+15005550006");
    assert.match(sentForm.get("Body"), /verification code is \d{6}/);
  } finally {
    global.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    if (registrationFixture) registrationFixture.otpSentAt = null;
  }
});

test("documented OTP registration, password reset and re-login flow works in development mode", async () => {
  let issuedOtp;
  const originalLog = console.log;
  console.log = (line) => {
    const match = String(line).match(/OTP for 9876543789: (\d{6})/);
    if (match) issuedOtp = match[1];
  };
  let sendResponse;
  try {
    sendResponse = await request("/auth/send-otp", {
      method: "POST",
      body: JSON.stringify({ fullName: "Flow Test User", mobileNumber: "9876543789" }),
    });
  } finally {
    console.log = originalLog;
  }
  assert.equal(sendResponse.status, 200);
  assert.match(issuedOtp, /^\d{6}$/);

  const wrongOtp = await request("/auth/verify-otp", {
    method: "POST",
    body: JSON.stringify({ mobileNumber: "9876543789", otp: "000000" }),
  });
  assert.equal(wrongOtp.status, 400);

  const verified = await request("/auth/verify-otp", {
    method: "POST",
    body: JSON.stringify({ mobileNumber: "9876543789", otp: issuedOtp }),
  });
  assert.equal(verified.status, 200);

  const registered = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ fullName: "Flow Test User", mobileNumber: "9876543789", password: "Test@1234", confirmPassword: "Test@1234" }),
  });
  assert.equal(registered.status, 200);
  assert.equal((await registered.json()).data.user.isMobileVerified, true);
  assert.notEqual(registrationFixture.password, "Test@1234");

  const resetStart = await request("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ identifier: "9876543789" }),
  });
  const resetStartBody = await resetStart.json();
  assert.equal(resetStart.status, 200);
  assert.ok(resetStartBody.data.resetToken);

  const reset = await request("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token: resetStartBody.data.resetToken, newPassword: "NewPassword123" }),
  });
  assert.equal(reset.status, 200);
  assert.equal(registrationFixture.resetPasswordToken, undefined);

  const loginAfterReset = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ mobileNumber: "9876543789", password: "NewPassword123" }),
  });
  assert.equal(loginAfterReset.status, 200);

  const oldPassword = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ mobileNumber: "9876543789", password: "Test@1234" }),
  });
  assert.equal(oldPassword.status, 401);
});

test("user can list and fetch only their own booking records", async () => {
  const listResponse = await request("/bookings?page=1&limit=5", { auth: true });
  assert.equal(listResponse.status, 200);
  assert.equal((await listResponse.json()).data.items.length, 1);

  const detailResponse = await request(`/bookings/${pendingBookingId}`, { auth: true });
  assert.equal(detailResponse.status, 200);
  assert.equal((await detailResponse.json()).data.packageSnapshot.title, "API Test Tour");
});

test("cancellation records a request without pretending refund was completed", async () => {
  const response = await request(`/bookings/${pendingBookingId}/cancel`, {
    method: "POST",
    auth: true,
    body: JSON.stringify({ reason: "Schedule changed" }),
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.data.cancellation.status, "requested");
  assert.equal(body.data.cancellation.refundStatus, "not_requested");
});

test("reviews are accepted only for completed trips", async () => {
  const response = await request(`/bookings/${completedBookingId}/reviews`, {
    method: "POST",
    auth: true,
    body: JSON.stringify({ rating: 5, comment: "Excellent trip" }),
  });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).data.rating, 5);

  const earlyReview = await request(`/bookings/${pendingBookingId}/reviews`, {
    method: "POST",
    auth: true,
    body: JSON.stringify({ rating: 5 }),
  });
  assert.equal(earlyReview.status, 409);
});

test("payment order creation and checkout verification follow the backend amount and signature", async () => {
  const orderResponse = await request(`/bookings/${payableBookingId}/payment-order`, { method: "POST", auth: true });
  const orderBody = await orderResponse.json();
  assert.equal(orderResponse.status, 201);
  assert.equal(orderBody.data.orderId, "order_mock_123");
  assert.equal(orderBody.data.amount, 250000);
  assert.equal(orderBody.data.keyId, "rzp_test_mockKeyId");
  assert.equal(paymentFixture.status, "created");

  const signature = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update("order_mock_123|pay_mock_123")
    .digest("hex");
  const verifyResponse = await request("/payments/verify", {
    method: "POST",
    auth: true,
    body: JSON.stringify({ razorpay_order_id: "order_mock_123", razorpay_payment_id: "pay_mock_123", razorpay_signature: signature }),
  });
  const verifyBody = await verifyResponse.json();
  assert.equal(verifyResponse.status, 200);
  assert.equal(verifyBody.data.paymentStatus, "paid");
  assert.equal(payableBooking.paymentStatus, "paid");
});

test("refund remains blocked until approval and then uses the approved amount", async () => {
  const blocked = await request(`/bookings/${payableBookingId}/refund`, { method: "POST", auth: true, body: JSON.stringify({}) });
  assert.equal(blocked.status, 409);

  payableBooking.cancellation.status = "approved";
  payableBooking.cancellation.approvedRefundAmount = 1000;
  payableBooking.cancellation.refundStatus = "requested";
  const refundResponse = await request(`/bookings/${payableBookingId}/refund`, { method: "POST", auth: true, body: JSON.stringify({}) });
  const refundBody = await refundResponse.json();
  assert.equal(refundResponse.status, 201);
  assert.equal(refundBody.data.razorpayRefundId, "rfnd_mock_123");
  assert.equal(refundBody.data.amountPaise, 100000);
  assert.equal(refundBody.data.status, "processing");

  const refundStatus = await request(`/bookings/${payableBookingId}/refund`, { auth: true });
  assert.equal(refundStatus.status, 200);
  assert.equal((await refundStatus.json()).data.status, "processing");
});

test("payment and refund status APIs process signed, duplicate-safe webhooks", async () => {
  const statusResponse = await request(`/bookings/${payableBookingId}/payment`, { auth: true });
  assert.equal(statusResponse.status, 200);
  assert.equal((await statusResponse.json()).data.razorpayPaymentId, "pay_mock_123");

  const event = { event: "refund.processed", payload: { refund: { entity: { id: "rfnd_mock_123", payment_id: "pay_mock_123", amount: 100000 } } } };
  const rawBody = JSON.stringify(event);
  const webhookSignature = crypto.createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest("hex");
  const sendWebhook = () => request("/payments/razorpay/webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Razorpay-Signature": webhookSignature, "X-Razorpay-Event-Id": "evt_mock_123" },
    body: rawBody,
  });

  const firstEvent = await sendWebhook();
  assert.equal(firstEvent.status, 200);
  assert.equal((await firstEvent.json()).duplicate, false);
  assert.equal(payableBooking.cancellation.refundStatus, "completed");
  assert.equal(payableBooking.paymentStatus, "partially_refunded");
  const duplicateEvent = await sendWebhook();
  assert.equal(duplicateEvent.status, 200);
  assert.equal((await duplicateEvent.json()).duplicate, true);
});
