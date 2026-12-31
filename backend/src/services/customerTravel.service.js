const mongoose = require("mongoose");
const VendorTour = require("../models/VendorTour");
const VendorBooking = require("../models/VendorBooking");
const VendorReview = require("../models/VendorReview");
const PaymentAttempt = require("../models/PaymentAttempt");
const razorpay = require("../utils/razorpay.client");
const crypto = require("crypto");

const notFound = (message) => Object.assign(new Error(message), { statusCode: 404 });

const listPublicTours = async ({ destination, page, limit }) => {
  const filter = { status: "published" };
  if (destination) filter.destination = { $regex: destination.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  const [items, total] = await Promise.all([
    VendorTour.find(filter).select("title description destination durationDays pricePerPerson capacity inclusions vendor createdAt").populate("vendor", "name").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    VendorTour.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

const createBooking = async (customer, { tourId, travelDate, travelers, notes }) => {
  if (!mongoose.isValidObjectId(tourId)) throw notFound("Tour not found.");
  const tour = await VendorTour.findOne({ _id: tourId, status: "published" });
  if (!tour) throw notFound("Tour not found or no longer available.");
  if (travelers > tour.capacity) {
    const error = new Error(`This tour supports up to ${tour.capacity} travelers per booking.`);
    error.statusCode = 400;
    throw error;
  }
  if (travelDate && new Date(travelDate) <= new Date()) {
    const error = new Error("travelDate must be in the future.");
    error.statusCode = 400;
    throw error;
  }
  return VendorBooking.create({
    vendor: tour.vendor,
    tour: tour._id,
    customer: customer.id,
    customerName: customer.fullName,
    customerPhone: customer.mobileNumber,
    destination: tour.destination,
    travelDate: travelDate || null,
    travelers,
    totalAmount: tour.pricePerPerson * travelers,
    notes: notes || "",
    status: "inquiry",
  });
};

const listCustomerBookings = async (customerId, { page, limit }) => {
  const [items, total] = await Promise.all([
    VendorBooking.find({ customer: customerId }).populate("tour", "title destination durationDays").populate("vendor", "name").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    VendorBooking.countDocuments({ customer: customerId }),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

const getCustomerBooking = async (customerId, bookingId) => {
  if (!mongoose.isValidObjectId(bookingId)) throw notFound("Booking not found.");
  const booking = await VendorBooking.findOne({ _id: bookingId, customer: customerId }).populate("tour", "title destination durationDays").populate("vendor", "name");
  if (!booking) throw notFound("Booking not found.");
  return booking;
};

const createReview = async (customer, bookingId, { rating, comment }) => {
  if (!mongoose.isValidObjectId(bookingId)) throw notFound("Completed booking not found.");
  const booking = await VendorBooking.findOne({ _id: bookingId, customer: customer.id, status: "completed" });
  if (!booking) throw notFound("Only your completed bookings can be reviewed.");
  try {
    return await VendorReview.create({
      vendor: booking.vendor,
      tour: booking.tour,
      booking: booking._id,
      reviewedBy: customer.id,
      customerName: customer.fullName,
      rating,
      comment: comment || "",
    });
  } catch (error) {
    if (error.code === 11000) {
      error.statusCode = 409;
      error.message = "A review has already been submitted for this booking.";
    }
    throw error;
  }
};

const createPaymentOrder = async (customerId, bookingId) => {
  if (!mongoose.isValidObjectId(bookingId)) throw notFound("Booking not found.");
  const booking = await VendorBooking.findOne({ _id: bookingId, customer: customerId });
  if (!booking) throw notFound("Booking not found.");
  if (!["inquiry", "confirmed"].includes(booking.status)) {
    const error = new Error("Only active booking inquiries can be paid.");
    error.statusCode = 409;
    throw error;
  }
  if (booking.paymentStatus === "paid") {
    const error = new Error("This booking is already paid.");
    error.statusCode = 409;
    throw error;
  }
  const capturedAttempt = await PaymentAttempt.findOne({ booking: booking._id, status: "captured" });
  if (capturedAttempt) {
    await VendorBooking.updateOne({ _id: booking._id }, { $set: { paymentStatus: "paid" } });
    const error = new Error("This booking is already paid.");
    error.statusCode = 409;
    throw error;
  }
  const amount = Math.round(booking.totalAmount * 100);
  if (!Number.isSafeInteger(amount) || amount < 100) {
    const error = new Error("Booking total must be at least INR 1.00 and within the supported amount range.");
    error.statusCode = 400;
    throw error;
  }
  const existing = await PaymentAttempt.findOne({ booking: booking._id, status: { $in: ["created", "authorized"] } }).sort({ createdAt: -1 });
  if (existing) return { keyId: process.env.RAZORPAY_KEY_ID, orderId: existing.razorpayOrderId, amount: existing.amount, currency: existing.currency, status: existing.status };

  const order = await razorpay.paymentRequest({
    method: "POST",
    path: "/orders",
    body: {
      amount,
      currency: booking.currency || "INR",
      receipt: `bk-${booking._id}-${crypto.randomUUID().slice(0, 8)}`,
      notes: { bookingId: String(booking._id), vendorId: String(booking.vendor) },
    },
  });
  const attempt = await PaymentAttempt.create({
    booking: booking._id,
    customer: customerId,
    vendor: booking.vendor,
    razorpayOrderId: order.id,
    amount,
    currency: booking.currency || "INR",
    status: "created",
  });
  return { keyId: process.env.RAZORPAY_KEY_ID, orderId: attempt.razorpayOrderId, amount: attempt.amount, currency: attempt.currency, status: attempt.status };
};

const verifyPayment = async (customerId, bookingId, { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature }) => {
  if (!process.env.RAZORPAY_KEY_SECRET) {
    const error = new Error("Razorpay credentials are not configured on the server.");
    error.statusCode = 503;
    throw error;
  }
  if (!mongoose.isValidObjectId(bookingId)) throw notFound("Booking not found.");
  const attempt = await PaymentAttempt.findOne({ booking: bookingId, customer: customerId, razorpayOrderId: orderId });
  if (!attempt) throw notFound("Payment order not found.");
  if (attempt.status === "captured") {
    await VendorBooking.updateOne({ _id: bookingId, customer: customerId }, { $set: { paymentStatus: "paid" } });
    return { paymentStatus: "paid", bookingId, paymentId: attempt.razorpayPaymentId };
  }
  const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(`${attempt.razorpayOrderId}|${paymentId}`).digest();
  let supplied;
  try { supplied = Buffer.from(signature, "hex"); } catch { supplied = Buffer.alloc(0); }
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
    const error = new Error("Payment signature verification failed.");
    error.statusCode = 400;
    throw error;
  }

  const payment = await razorpay.paymentRequest({ path: `/payments/${encodeURIComponent(paymentId)}` });
  if (payment.order_id !== attempt.razorpayOrderId || payment.amount !== attempt.amount || payment.currency !== attempt.currency) {
    const error = new Error("Payment details do not match this booking.");
    error.statusCode = 400;
    throw error;
  }
  if (payment.status === "captured") {
    attempt.status = "captured";
    attempt.razorpayPaymentId = payment.id;
    attempt.paidAt = new Date();
    await attempt.save();
    await VendorBooking.updateOne({ _id: bookingId, customer: customerId }, { $set: { paymentStatus: "paid" } });
    return { paymentStatus: "paid", bookingId, paymentId: payment.id };
  }
  if (payment.status === "authorized") {
    attempt.status = "authorized";
    attempt.razorpayPaymentId = payment.id;
    await attempt.save();
    return { paymentStatus: "authorized", bookingId, paymentId: payment.id };
  }
  attempt.status = "failed";
  attempt.razorpayPaymentId = payment.id;
  await attempt.save();
  return { paymentStatus: "failed", bookingId, paymentId: payment.id };
};

module.exports = { listPublicTours, createBooking, listCustomerBookings, getCustomerBooking, createReview, createPaymentOrder, verifyPayment };
