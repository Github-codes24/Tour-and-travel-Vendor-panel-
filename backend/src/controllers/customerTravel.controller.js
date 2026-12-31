const service = require("../services/customerTravel.service");

const wrap = (handler) => async (req, res, next) => {
  try { await handler(req, res); } catch (error) { next(error); }
};

module.exports = {
  listTours: wrap(async (req, res) => {
    const page = Number.parseInt(req.query.page || "1", 10);
    const limit = Number.parseInt(req.query.limit || "20", 10);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) return res.status(400).json({ success: false, message: "page must be positive and limit must be from 1 to 100." });
    const data = await service.listPublicTours({ destination: req.query.destination, page, limit });
    return res.status(200).json({ success: true, message: "Published tours fetched successfully.", data });
  }),
  createBooking: wrap(async (req, res) => res.status(201).json({ success: true, message: "Booking inquiry submitted successfully.", data: await service.createBooking(req.customer, req.body) })),
  listBookings: wrap(async (req, res) => {
    const page = Number.parseInt(req.query.page || "1", 10);
    const limit = Number.parseInt(req.query.limit || "20", 10);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) return res.status(400).json({ success: false, message: "page must be positive and limit must be from 1 to 100." });
    return res.status(200).json({ success: true, message: "Your bookings fetched successfully.", data: await service.listCustomerBookings(req.customer.id, { page, limit }) });
  }),
  getBooking: wrap(async (req, res) => res.status(200).json({ success: true, message: "Booking fetched successfully.", data: await service.getCustomerBooking(req.customer.id, req.params.bookingId) })),
  createPaymentOrder: wrap(async (req, res) => res.status(201).json({ success: true, message: "Payment order created successfully.", data: await service.createPaymentOrder(req.customer.id, req.params.bookingId) })),
  verifyPayment: wrap(async (req, res) => {
    const data = await service.verifyPayment(req.customer.id, req.params.bookingId, req.body);
    return res.status(data.paymentStatus === "authorized" ? 202 : 200).json({ success: true, message: data.paymentStatus === "paid" ? "Payment captured successfully." : `Payment status: ${data.paymentStatus}.`, data });
  }),
  createReview: wrap(async (req, res) => res.status(201).json({ success: true, message: "Review submitted successfully.", data: await service.createReview(req.customer, req.params.bookingId, req.body) })),
};
