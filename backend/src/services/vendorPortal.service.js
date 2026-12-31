const mongoose = require("mongoose");
const VendorTour = require("../models/VendorTour");
const VendorBooking = require("../models/VendorBooking");
const VendorPayout = require("../models/VendorPayout");
const VendorReview = require("../models/VendorReview");
const VendorPayoutAccount = require("../models/VendorPayoutAccount");
const PaymentAttempt = require("../models/PaymentAttempt");
const { payoutRequest } = require("../utils/razorpay.client");
const crypto = require("crypto");

const allowedBookingStatuses = ["inquiry", "confirmed", "cancelled", "completed"];
const notFound = (message) => Object.assign(new Error(message), { statusCode: 404 });

const getOwnedDocument = async (Model, vendorId, id, modelName) => {
  if (!mongoose.isValidObjectId(id)) throw notFound(`${modelName} not found.`);
  const doc = await Model.findOne({ _id: id, vendor: vendorId });
  if (!doc) throw notFound(`${modelName} not found.`);
  return doc;
};

const createBooking = async (vendorId, input) => {
  if (input.tour) {
    if (!mongoose.isValidObjectId(input.tour)) throw notFound("Tour not found.");
    const tour = await VendorTour.findOne({ _id: input.tour, vendor: vendorId });
    if (!tour) throw notFound("Tour not found.");
  }
  return VendorBooking.create({ vendor: vendorId, ...input });
};

const listBookings = async (vendorId, { status, page, limit }) => {
  const filter = { vendor: vendorId };
  if (status) filter.status = status;
  const [items, total] = await Promise.all([
    VendorBooking.find(filter).populate("tour", "title destination").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    VendorBooking.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

const getBooking = (vendorId, id) => getOwnedDocument(VendorBooking, vendorId, id, "Booking");

const updateBookingStatus = async (vendorId, id, status) => {
  if (!allowedBookingStatuses.includes(status)) {
    const error = new Error(`status must be one of: ${allowedBookingStatuses.join(", ")}.`);
    error.statusCode = 400;
    throw error;
  }
  const booking = await getOwnedDocument(VendorBooking, vendorId, id, "Booking");
  const transitions = { inquiry: ["confirmed", "cancelled"], confirmed: ["cancelled", "completed"] };
  if (!transitions[booking.status]?.includes(status)) {
    const error = new Error(`Booking cannot move from ${booking.status} to ${status}.`);
    error.statusCode = 409;
    throw error;
  }
  if (status === "completed" && (!booking.travelDate || booking.travelDate > new Date())) {
    const error = new Error("A booking can only be completed after its travel date.");
    error.statusCode = 400;
    throw error;
  }
  booking.status = status;
  await booking.save();
  return booking;
};

const getPayoutSummary = async (vendorId, currency = "INR") => {
  const [earnedRows, reservedRows] = await Promise.all([
    VendorBooking.aggregate([
      { $match: { vendor: new mongoose.Types.ObjectId(vendorId), customer: { $ne: null }, status: "completed", paymentStatus: "paid", currency } },
      { $group: { _id: null, amount: { $sum: "$totalAmount" } } },
    ]),
    VendorPayout.aggregate([
      { $match: { vendor: new mongoose.Types.ObjectId(vendorId), currency, status: { $in: ["requested", "processing", "paid"] } } },
      { $group: { _id: null, amount: { $sum: "$amount" } } },
    ]),
  ]);
  const earned = earnedRows[0]?.amount || 0;
  const reserved = reservedRows[0]?.amount || 0;
  return { currency, completedBookingEarnings: earned, alreadyRequestedOrPaid: reserved, available: Math.max(0, earned - reserved) };
};

const listPayments = async (vendorId, { status, page, limit }) => {
  const filter = { vendor: vendorId };
  if (status) filter.status = status;
  const [items, total, totals] = await Promise.all([
    PaymentAttempt.find(filter)
      .populate({ path: "booking", select: "customerName destination travelDate travelers totalAmount currency status paymentStatus", populate: { path: "tour", select: "title" } })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    PaymentAttempt.countDocuments(filter),
    PaymentAttempt.aggregate([
      { $match: { vendor: new mongoose.Types.ObjectId(vendorId) } },
      { $group: { _id: { status: "$status", currency: "$currency" }, amountPaise: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
  ]);
  const byCurrency = {};
  for (const { _id, amountPaise, count } of totals) {
    const currency = _id.currency || "INR";
    byCurrency[currency] ||= { paid: 0, pending: 0, failed: 0, byStatus: {} };
    const amount = amountPaise / 100;
    byCurrency[currency].byStatus[_id.status] = { count, amount };
    if (_id.status === "captured") byCurrency[currency].paid += amount;
    if (_id.status === "created" || _id.status === "authorized") byCurrency[currency].pending += amount;
    if (_id.status === "failed") byCurrency[currency].failed += amount;
  }
  return {
    summary: { byCurrency },
    items: items.map((payment) => ({
      id: payment._id,
      booking: payment.booking,
      orderId: payment.razorpayOrderId,
      paymentId: payment.razorpayPaymentId || null,
      amount: payment.amount / 100,
      currency: payment.currency,
      status: payment.status,
      paidAt: payment.paidAt,
      createdAt: payment.createdAt,
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
};

const requestPayout = async (vendorId, { amount, currency = "INR", note }) => {
  if (currency !== "INR") {
    const error = new Error("RazorpayX vendor payouts currently support INR only.");
    error.statusCode = 400;
    throw error;
  }
  const summary = await getPayoutSummary(vendorId, currency);
  if (amount > summary.available) {
    const error = new Error(`Requested amount exceeds your available balance (${summary.available} ${currency}).`);
    error.statusCode = 400;
    throw error;
  }
  return VendorPayout.create({ vendor: vendorId, amount, currency, note, status: "requested" });
};

const listPayouts = async (vendorId, { page, limit }) => {
  const [items, total] = await Promise.all([
    VendorPayout.find({ vendor: vendorId }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    VendorPayout.countDocuments({ vendor: vendorId }),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

const processPayout = async (adminId, payoutId, { status, reference = "", adminNote = "" }) => {
  if (!mongoose.isValidObjectId(payoutId)) throw notFound("Payout not found.");
  const payout = await VendorPayout.findById(payoutId);
  if (!payout) throw notFound("Payout not found.");
  const transitions = { requested: ["processing", "rejected"] };
  if (!transitions[payout.status]?.includes(status)) {
    const error = new Error(`Payout cannot move from ${payout.status} to ${status}.`);
    error.statusCode = 409;
    throw error;
  }
  if (status === "processing") {
    if (payout.currency !== "INR") {
      const error = new Error("RazorpayX vendor payouts currently support INR only.");
      error.statusCode = 400;
      throw error;
    }
    const account = await VendorPayoutAccount.findOne({ vendor: payout.vendor });
    if (!account) {
      const error = new Error("Vendor has not linked a RazorpayX payout bank account.");
      error.statusCode = 409;
      throw error;
    }
    const accountNumber = process.env.RAZORPAYX_ACCOUNT_NUMBER;
    if (!accountNumber) {
      const error = new Error("RazorpayX payout account is not configured.");
      error.statusCode = 503;
      throw error;
    }
    if (!payout.payoutIdempotencyKey) {
      payout.payoutIdempotencyKey = crypto.randomUUID();
      await payout.save();
    }
    const amount = Math.round(payout.amount * 100);
    const payoutMode = process.env.RAZORPAYX_PAYOUT_MODE || "IMPS";
    if (!["IMPS", "NEFT", "RTGS"].includes(payoutMode)) {
      const error = new Error("RAZORPAYX_PAYOUT_MODE must be IMPS, NEFT or RTGS.");
      error.statusCode = 503;
      throw error;
    }
    const result = await payoutRequest({
      method: "POST",
      path: "/payouts",
      headers: { "X-Payout-Idempotency": payout.payoutIdempotencyKey },
      body: {
        account_number: accountNumber,
        fund_account_id: account.razorpayFundAccountId,
        amount,
        currency: "INR",
        mode: payoutMode,
        purpose: "vendor bill",
        queue_if_low_balance: true,
        reference_id: String(payout._id),
        narration: "Safar2You vendor payout",
        notes: { local_payout_id: String(payout._id), vendor_id: String(payout.vendor) },
      },
    });
    payout.razorpayPayoutId = result.id;
    payout.status = result.status === "processed" ? "paid" : result.status === "reversed" ? "reversed" : ["rejected", "cancelled", "failed"].includes(result.status) ? "rejected" : "processing";
    payout.reference = result.utr || reference.trim();
    payout.adminNote = adminNote.trim();
    payout.processedBy = adminId;
    if (payout.status === "paid") payout.paidAt = new Date();
    await payout.save();
    return payout;
  }
  payout.status = status;
  payout.reference = reference.trim();
  payout.adminNote = adminNote.trim();
  payout.processedBy = adminId;
  if (status === "paid") payout.paidAt = new Date();
  await payout.save();
  return payout;
};

const listAllPayouts = async ({ status, page, limit }) => {
  const filter = status ? { status } : {};
  const [items, total] = await Promise.all([
    VendorPayout.find(filter).populate("vendor", "name email").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    VendorPayout.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

const listReviews = async (vendorId, { page, limit }) => {
  const [items, total, aggregate] = await Promise.all([
    VendorReview.find({ vendor: vendorId }).populate("tour", "title").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    VendorReview.countDocuments({ vendor: vendorId }),
    VendorReview.aggregate([{ $match: { vendor: new mongoose.Types.ObjectId(vendorId) } }, { $group: { _id: null, averageRating: { $avg: "$rating" }, count: { $sum: 1 } } }]),
  ]);
  return { items, averageRating: aggregate[0]?.averageRating || 0, totalReviews: total, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

const respondToReview = async (vendorId, id, response) => {
  const review = await getOwnedDocument(VendorReview, vendorId, id, "Review");
  review.response = response.trim();
  review.respondedAt = new Date();
  await review.save();
  return review;
};

const getDashboard = async (vendorId) => {
  const vendor = new mongoose.Types.ObjectId(vendorId);
  const [tourCount, bookingGroups, payoutGroups, reviewStats, recentBookings] = await Promise.all([
    VendorTour.countDocuments({ vendor }),
    VendorBooking.aggregate([
      { $match: { vendor } },
      { $group: { _id: "$status", count: { $sum: 1 }, sales: { $sum: { $cond: [{ $in: ["$status", ["confirmed", "completed"]] }, "$totalAmount", 0] } } } },
    ]),
    VendorPayout.aggregate([{ $match: { vendor } }, { $group: { _id: "$status", amount: { $sum: "$amount" }, count: { $sum: 1 } } }]),
    VendorReview.aggregate([{ $match: { vendor } }, { $group: { _id: null, averageRating: { $avg: "$rating" }, total: { $sum: 1 } } }]),
    VendorBooking.find({ vendor }).sort({ createdAt: -1 }).limit(5).select("customerName destination travelDate travelers totalAmount status createdAt"),
  ]);
  const countByStatus = (groups) => Object.fromEntries(groups.map(({ _id, count }) => [_id, count]));
  return {
    tours: { total: tourCount },
    bookings: { total: bookingGroups.reduce((sum, group) => sum + group.count, 0), byStatus: countByStatus(bookingGroups), sales: bookingGroups.reduce((sum, group) => sum + group.sales, 0) },
    payouts: { byStatus: Object.fromEntries(payoutGroups.map(({ _id, amount }) => [_id, amount])) },
    reviews: { total: reviewStats[0]?.total || 0, averageRating: reviewStats[0]?.averageRating || 0 },
    recentBookings,
  };
};

module.exports = { createBooking, listBookings, getBooking, updateBookingStatus, requestPayout, getPayoutSummary, listPayments, listPayouts, processPayout, listAllPayouts, listReviews, respondToReview, getDashboard };
