const service = require("../services/userPanel.service");
const paymentService = require("../services/userPayment.service");
const { successResponse } = require("../utils/response");

exports.listPackages = async (req, res, next) => {
  try { return successResponse(res, "Packages retrieved successfully", await service.listPackages(req.query)); }
  catch (error) { return next(error); }
};

exports.getPackage = async (req, res, next) => {
  try { return successResponse(res, "Package retrieved successfully", await service.getPackage(req.params.packageId)); }
  catch (error) { return next(error); }
};

exports.createBooking = async (req, res, next) => {
  try {
    const booking = await service.createBooking(req.user._id, req.body);
    const message = booking.bookingMode === "instant"
      ? "Booking created. Complete payment to confirm it."
      : "Booking request submitted for vendor confirmation.";
    return successResponse(res, message, booking, 201);
  }
  catch (error) { return next(error); }
};

exports.listBookings = async (req, res, next) => {
  try { return successResponse(res, "Bookings retrieved successfully", await service.listBookings(req.user._id, req.query)); }
  catch (error) { return next(error); }
};

exports.getBooking = async (req, res, next) => {
  try { return successResponse(res, "Booking retrieved successfully", await service.getBooking(req.user._id, req.params.bookingId)); }
  catch (error) { return next(error); }
};

exports.requestCancellation = async (req, res, next) => {
  try { return successResponse(res, "Cancellation request submitted for policy review", await service.requestCancellation(req.user._id, req.params.bookingId, req.body?.reason)); }
  catch (error) { return next(error); }
};

exports.createReview = async (req, res, next) => {
  try { return successResponse(res, "Review submitted successfully", await service.createReview(req.user._id, req.params.bookingId, req.body), 201); }
  catch (error) { return next(error); }
};

exports.createPaymentOrder = async (req, res, next) => {
  try { return successResponse(res, "Payment order created successfully", await paymentService.createOrder(req.user._id, req.params.bookingId), 201); }
  catch (error) { return next(error); }
};

exports.verifyPayment = async (req, res, next) => {
  try { return successResponse(res, "Payment status verified", await paymentService.verifyCheckout(req.user._id, req.body)); }
  catch (error) { return next(error); }
};

exports.getPayment = async (req, res, next) => {
  try { return successResponse(res, "Payment status retrieved", await paymentService.getBookingPayment(req.user._id, req.params.bookingId)); }
  catch (error) { return next(error); }
};

exports.createRefund = async (req, res, next) => {
  try { return successResponse(res, "Approved refund submitted", await paymentService.requestApprovedRefund(req.user._id, req.params.bookingId), 201); }
  catch (error) { return next(error); }
};

exports.getRefund = async (req, res, next) => {
  try { return successResponse(res, "Refund status retrieved", await paymentService.getBookingRefund(req.user._id, req.params.bookingId)); }
  catch (error) { return next(error); }
};

exports.razorpayWebhook = async (req, res, next) => {
  try {
    const result = await paymentService.processWebhook(req.body, req.get("x-razorpay-signature"), req.get("x-razorpay-event-id"));
    return res.status(200).json({ success: true, received: true, duplicate: result.duplicate });
  } catch (error) { return next(error); }
};
