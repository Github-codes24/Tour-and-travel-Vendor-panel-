const crypto = require("crypto");
const UserBooking = require("../models/UserBooking");
const UserPayment = require("../models/UserPayment");
const UserRefund = require("../models/UserRefund");
const UserPaymentWebhookEvent = require("../models/UserPaymentWebhookEvent");

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

const credentials = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw fail("Razorpay is not configured on the backend", 503);
  return { keyId, keySecret };
};

const razorpayRequest = async (path, { method = "GET", body, headers = {} } = {}) => {
  const { keyId, keySecret } = credentials();
  let response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw fail("Could not connect to the payment provider", 502);
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result?.error?.description || "Razorpay request failed");
    error.statusCode = response.status >= 500 ? 502 : response.status === 409 ? 409 : 400;
    throw error;
  }
  return result;
};

exports.createOrder = async (userId, bookingId) => {
  const booking = await UserBooking.findOne({ _id: bookingId, userId });
  if (!booking) throw fail("Booking not found", 404);
  if (booking.status === "cancelled" || booking.status === "completed") throw fail("This booking cannot be paid", 409);
  if (["paid", "partially_refunded", "refunded"].includes(booking.paymentStatus)) throw fail("This booking is already paid", 409);
  if (booking.bookingMode === "request" && booking.status !== "confirmed") {
    throw fail("Payment is available after the vendor confirms this booking", 409);
  }
  if (["requested", "approved"].includes(booking.cancellation?.status)) throw fail("Payment is unavailable while cancellation is under review", 409);

  const previousPayment = await UserPayment.findOne({ bookingId: booking._id, userId, status: { $in: ["created", "authorized"] } }).sort({ createdAt: -1 });
  if (previousPayment) {
    if (previousPayment.status === "authorized") throw fail("Payment is authorized and awaiting capture confirmation", 409);
    const { keyId } = credentials();
    return { keyId, orderId: previousPayment.razorpayOrderId, amount: previousPayment.amountPaise, currency: previousPayment.currency, bookingReference: booking.bookingReference };
  }

  const amountPaise = Math.round(Number(booking.totalAmount) * 100);
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) throw fail("Booking amount is invalid for Razorpay", 409);
  const currency = booking.packageSnapshot.currency || "INR";
  if (currency !== "INR") throw fail("Only INR bookings are currently supported for payment", 409);
  const receipt = `b${booking._id.toString().slice(-14)}${crypto.randomBytes(4).toString("hex")}`.slice(0, 40);
  const order = await razorpayRequest("/orders", {
    method: "POST",
    body: {
      amount: amountPaise,
      currency,
      receipt,
      notes: { bookingId: booking._id.toString(), bookingReference: booking.bookingReference },
    },
  });

  if (order.amount !== amountPaise || order.currency !== currency || typeof order.id !== "string") {
    throw fail("Payment provider returned an unexpected order", 502);
  }

  await UserPayment.create({
    bookingId: booking._id,
    userId,
    razorpayOrderId: order.id,
    amountPaise: order.amount,
    currency: order.currency,
  });
  booking.paymentStatus = "processing";
  await booking.save();

  const { keyId } = credentials();
  return { keyId, orderId: order.id, amount: order.amount, currency: order.currency, bookingReference: booking.bookingReference };
};

const safeEqualHex = (left, right) => {
  if (typeof left !== "string" || typeof right !== "string" || !/^[\da-f]{64}$/i.test(left) || !/^[\da-f]{64}$/i.test(right)) return false;
  return crypto.timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"));
};

exports.verifyCheckout = async (userId, input) => {
  const orderId = String(input?.razorpay_order_id || "").trim();
  const paymentId = String(input?.razorpay_payment_id || "").trim();
  const suppliedSignature = String(input?.razorpay_signature || "").trim();
  if (!orderId || !paymentId || !suppliedSignature) throw fail("Razorpay order, payment and signature are required");

  const payment = await UserPayment.findOne({ razorpayOrderId: orderId, userId });
  if (!payment) throw fail("Payment order not found", 404);
  if (payment.status === "captured") {
    if (payment.razorpayPaymentId !== paymentId) throw fail("Payment does not match the captured order", 409);
    return { paymentStatus: "paid", bookingId: payment.bookingId };
  }

  const { keySecret } = credentials();
  const expectedSignature = crypto.createHmac("sha256", keySecret).update(`${payment.razorpayOrderId}|${paymentId}`).digest("hex");
  if (!safeEqualHex(expectedSignature, suppliedSignature)) throw fail("Payment signature verification failed", 400);

  const providerPayment = await razorpayRequest(`/payments/${encodeURIComponent(paymentId)}`);
  if (providerPayment.order_id !== payment.razorpayOrderId || providerPayment.amount !== payment.amountPaise || providerPayment.currency !== payment.currency) {
    throw fail("Payment details do not match the booking order", 400);
  }

  payment.razorpayPaymentId = paymentId;
  payment.signatureVerifiedAt = new Date();
  payment.status = providerPayment.status === "captured" || providerPayment.captured === true ? "captured" : providerPayment.status === "authorized" ? "authorized" : "failed";
  await payment.save();

  const booking = await UserBooking.findOne({ _id: payment.bookingId, userId });
  if (!booking) throw fail("Booking not found", 404);
  if (payment.status === "captured") {
    booking.paymentStatus = "paid";
    if (booking.cancellation?.status === "requested") booking.cancellation.refundStatus = "requested";
    else if (!["cancelled", "completed"].includes(booking.status)) booking.status = "confirmed";
  } else if (payment.status === "authorized") {
    booking.paymentStatus = "processing";
  } else {
    booking.paymentStatus = "failed";
  }
  await booking.save();
  return { paymentStatus: payment.status === "captured" ? "paid" : payment.status, bookingId: booking._id, bookingStatus: booking.status };
};

exports.getBookingPayment = async (userId, bookingId) => {
  const booking = await UserBooking.findOne({ _id: bookingId, userId }).select("_id");
  if (!booking) throw fail("Booking not found", 404);
  const payment = await UserPayment.findOne({ bookingId, userId }).sort({ createdAt: -1 }).select("razorpayOrderId razorpayPaymentId amountPaise currency status createdAt updatedAt").lean();
  return payment;
};

exports.requestApprovedRefund = async (userId, bookingId) => {
  const booking = await UserBooking.findOne({ _id: bookingId, userId });
  if (!booking) throw fail("Booking not found", 404);
  if (booking.cancellation?.status !== "approved") throw fail("Refund is available only after cancellation is approved", 409);
  if (booking.paymentStatus !== "paid") throw fail("Only a paid booking can be refunded", 409);

  const payment = await UserPayment.findOne({ bookingId: booking._id, userId, status: "captured" }).sort({ createdAt: -1 });
  if (!payment?.razorpayPaymentId) throw fail("Captured payment was not found", 409);

  const amountPaise = Math.round(Number(booking.cancellation.approvedRefundAmount) * 100);
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 100 || amountPaise > payment.amountPaise) {
    throw fail("An approved refund amount is required and must not exceed the captured payment", 409);
  }

  let refund = await UserRefund.findOne({ bookingId: booking._id, userId });
  if (refund?.razorpayRefundId) return refund;
  if (refund?.status === "failed") throw fail("Refund request failed. Contact support before retrying", 409);

  const idempotencyKey = `refund-${booking._id.toString()}`;
  if (!refund) {
    try {
      refund = await UserRefund.create({
        bookingId: booking._id,
        paymentId: payment._id,
        userId,
        razorpayPaymentId: payment.razorpayPaymentId,
        idempotencyKey,
        amountPaise,
        currency: payment.currency,
        status: "processing",
      });
    } catch (error) {
      if (error.code === 11000) {
        refund = await UserRefund.findOne({ bookingId: booking._id, userId });
        if (refund?.razorpayRefundId) return refund;
        if (!refund) throw error;
      } else {
        throw error;
      }
    }
  }

  if (refund.amountPaise !== amountPaise || refund.razorpayPaymentId !== payment.razorpayPaymentId) {
    throw fail("An existing refund request has different approved details", 409);
  }

  let providerRefund;
  try {
    providerRefund = await razorpayRequest(`/payments/${encodeURIComponent(payment.razorpayPaymentId)}/refund`, {
      method: "POST",
      headers: { "X-Refund-Idempotency": idempotencyKey },
      body: {
        amount: amountPaise,
        speed: "normal",
        receipt: booking.bookingReference,
        notes: { bookingId: booking._id.toString(), bookingReference: booking.bookingReference },
      },
    });
  } catch (error) {
    if (error.statusCode && error.statusCode < 500) {
      refund.status = "failed";
      await refund.save();
      booking.cancellation.refundStatus = "failed";
      await booking.save();
    }
    throw error;
  }

  refund.razorpayRefundId = providerRefund.id;
  refund.status = providerRefund.status === "processed" ? "completed" : providerRefund.status === "failed" ? "failed" : "processing";
  await refund.save();
  booking.cancellation.refundStatus = refund.status === "completed" ? "completed" : refund.status;
  if (refund.status === "completed") booking.paymentStatus = amountPaise === payment.amountPaise ? "refunded" : "partially_refunded";
  await booking.save();
  return refund;
};

exports.getBookingRefund = async (userId, bookingId) => {
  const booking = await UserBooking.findOne({ _id: bookingId, userId }).select("_id");
  if (!booking) throw fail("Booking not found", 404);
  return UserRefund.findOne({ bookingId, userId }).select("razorpayRefundId amountPaise currency status createdAt updatedAt").lean();
};

const updateFromWebhook = async (event, paymentEntity) => {
  if (["refund.processed", "refund.failed"].includes(event)) {
    const refundEntity = paymentEntity;
    if (!refundEntity?.id) return;
    const refund = await UserRefund.findOne({
      $or: [
        { razorpayRefundId: refundEntity.id },
        ...(refundEntity.payment_id ? [{ razorpayPaymentId: refundEntity.payment_id, status: "processing" }] : []),
      ],
    });
    if (!refund) return;
    if (refund.status === "completed" && event === "refund.failed") return;
    refund.razorpayRefundId = refundEntity.id;
    refund.status = event === "refund.processed" ? "completed" : "failed";
    await refund.save();
    const booking = await UserBooking.findById(refund.bookingId);
    if (!booking) return;
    booking.cancellation.refundStatus = refund.status;
    if (refund.status === "completed") {
      const payment = await UserPayment.findById(refund.paymentId);
      booking.paymentStatus = payment && refund.amountPaise === payment.amountPaise ? "refunded" : "partially_refunded";
    }
    await booking.save();
    return;
  }

  const orderId = paymentEntity?.order_id;
  if (!orderId) return;
  const payment = await UserPayment.findOne({ razorpayOrderId: orderId });
  if (!payment) return;

  const booking = await UserBooking.findById(payment.bookingId);
  if (!booking) return;
  if (event === "payment.captured") {
    if (paymentEntity.amount !== payment.amountPaise || paymentEntity.currency !== payment.currency) throw fail("Webhook payment amount mismatch", 400);
    payment.razorpayPaymentId = paymentEntity.id;
    payment.status = "captured";
    await payment.save();
    booking.paymentStatus = "paid";
    if (booking.cancellation?.status === "requested") booking.cancellation.refundStatus = "requested";
    else if (!["cancelled", "completed"].includes(booking.status)) booking.status = "confirmed";
    await booking.save();
  } else if (event === "payment.failed" && payment.status !== "captured") {
    payment.razorpayPaymentId = paymentEntity.id || payment.razorpayPaymentId;
    payment.status = "failed";
    await payment.save();
    booking.paymentStatus = "failed";
    await booking.save();
  }
};

exports.processWebhook = async (rawBody, signature, eventId) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw fail("Razorpay webhook is not configured", 503);
  if (!Buffer.isBuffer(rawBody) || !rawBody.length) throw fail("Invalid webhook payload", 400);
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  if (!safeEqualHex(expected, signature)) throw fail("Invalid Razorpay webhook signature", 400);
  if (!eventId) throw fail("Razorpay event ID is required", 400);

  let payload;
  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    throw fail("Invalid webhook JSON", 400);
  }

  try {
    await UserPaymentWebhookEvent.create({ eventId, eventType: payload.event || "unknown" });
  } catch (error) {
    if (error.code === 11000) return { duplicate: true };
    throw error;
  }

  try {
    const paymentEntity = ["refund.processed", "refund.failed"].includes(payload.event)
      ? payload?.payload?.refund?.entity
      : payload?.payload?.payment?.entity;
    if (["payment.captured", "payment.failed", "refund.processed", "refund.failed"].includes(payload.event)) {
      await updateFromWebhook(payload.event, paymentEntity);
    }
    return { duplicate: false };
  } catch (error) {
    await UserPaymentWebhookEvent.deleteOne({ eventId });
    throw error;
  }
};
