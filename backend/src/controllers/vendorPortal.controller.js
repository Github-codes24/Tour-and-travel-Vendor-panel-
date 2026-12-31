const service = require("../services/vendorPortal.service");

const wrap = (handler) => async (req, res, next) => {
  try { await handler(req, res); } catch (error) { next(error); }
};

module.exports = {
  dashboard: wrap(async (req, res) => res.status(200).json({ success: true, message: "Vendor dashboard fetched successfully.", data: await service.getDashboard(req.auth.id) })),
  createBooking: wrap(async (req, res) => res.status(201).json({ success: true, message: "Booking inquiry created successfully.", data: await service.createBooking(req.auth.id, req.body) })),
  listBookings: wrap(async (req, res) => {
    const { page, limit } = req.pagination;
    const statuses = ["inquiry", "confirmed", "cancelled", "completed"];
    if (req.query.status && !statuses.includes(req.query.status)) return res.status(400).json({ success: false, message: `status must be one of: ${statuses.join(", ")}.` });
    res.status(200).json({ success: true, message: "Bookings fetched successfully.", data: await service.listBookings(req.auth.id, { status: req.query.status, page, limit }) });
  }),
  getBooking: wrap(async (req, res) => res.status(200).json({ success: true, message: "Booking fetched successfully.", data: await service.getBooking(req.auth.id, req.params.bookingId) })),
  updateBookingStatus: wrap(async (req, res) => res.status(200).json({ success: true, message: "Booking status updated successfully.", data: await service.updateBookingStatus(req.auth.id, req.params.bookingId, req.body.status) })),
  requestPayout: wrap(async (req, res) => res.status(201).json({ success: true, message: "Payout request submitted for review.", data: await service.requestPayout(req.auth.id, req.body) })),
  payoutSummary: wrap(async (req, res) => {
    const currency = req.query.currency || "INR";
    if (!/^[A-Za-z]{3}$/.test(currency)) return res.status(400).json({ success: false, message: "currency must be a 3-letter currency code." });
    res.status(200).json({ success: true, message: "Payout balance fetched successfully.", data: await service.getPayoutSummary(req.auth.id, currency.toUpperCase()) });
  }),
  listPayments: wrap(async (req, res) => {
    const { page, limit } = req.pagination;
    const statuses = ["created", "authorized", "captured", "failed"];
    if (req.query.status && !statuses.includes(req.query.status)) return res.status(400).json({ success: false, message: `status must be one of: ${statuses.join(", ")}.` });
    res.status(200).json({ success: true, message: "Vendor payments fetched successfully.", data: await service.listPayments(req.auth.id, { status: req.query.status, page, limit }) });
  }),
  listPayouts: wrap(async (req, res) => {
    const { page, limit } = req.pagination;
    res.status(200).json({ success: true, message: "Payouts fetched successfully.", data: await service.listPayouts(req.auth.id, { page, limit }) });
  }),
  listReviews: wrap(async (req, res) => {
    const { page, limit } = req.pagination;
    res.status(200).json({ success: true, message: "Reviews fetched successfully.", data: await service.listReviews(req.auth.id, { page, limit }) });
  }),
  respondToReview: wrap(async (req, res) => res.status(200).json({ success: true, message: "Review response saved successfully.", data: await service.respondToReview(req.auth.id, req.params.reviewId, req.body.response) })),
};
