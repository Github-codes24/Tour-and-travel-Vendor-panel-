const bookingStatuses = ["inquiry", "confirmed", "cancelled", "completed"];

const validateBookingCreate = (req, res, next) => {
  const body = req.body || {};
  if (typeof body.customerName !== "string" || !body.customerName.trim() || typeof body.destination !== "string" || !body.destination.trim() || !Number.isInteger(body.travelers) || body.travelers < 1 || !Number.isFinite(body.totalAmount) || body.totalAmount < 0) {
    return res.status(400).json({ success: false, message: "customerName, destination, positive travelers and non-negative totalAmount are required." });
  }
  const allowed = ["tour", "customerName", "customerEmail", "customerPhone", "destination", "travelDate", "travelers", "totalAmount", "currency", "notes"];
  if (Object.keys(body).some((key) => !allowed.includes(key))) return res.status(400).json({ success: false, message: "Request contains unsupported fields." });
  if (body.customerEmail !== undefined && body.customerEmail !== "" && (typeof body.customerEmail !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.customerEmail))) return res.status(400).json({ success: false, message: "customerEmail must be a valid email address." });
  if (body.travelDate !== undefined && body.travelDate !== null && Number.isNaN(Date.parse(body.travelDate))) return res.status(400).json({ success: false, message: "travelDate must be a valid date." });
  if (body.currency !== undefined && (typeof body.currency !== "string" || !/^[A-Za-z]{3}$/.test(body.currency))) return res.status(400).json({ success: false, message: "currency must be a 3-letter currency code." });
  next();
};

const validateBookingStatus = (req, res, next) => {
  if (!bookingStatuses.includes(req.body?.status)) return res.status(400).json({ success: false, message: `status must be one of: ${bookingStatuses.join(", ")}.` });
  next();
};

const validatePayoutRequest = (req, res, next) => {
  const { amount, currency, note } = req.body || {};
  if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ success: false, message: "amount must be a positive number." });
  if (currency !== undefined && currency !== "INR") return res.status(400).json({ success: false, message: "RazorpayX vendor payouts currently support INR only." });
  if (note !== undefined && (typeof note !== "string" || note.length > 500)) return res.status(400).json({ success: false, message: "note must be a string of at most 500 characters." });
  if (Object.keys(req.body).some((key) => !["amount", "currency", "note"].includes(key))) return res.status(400).json({ success: false, message: "Request contains unsupported fields." });
  next();
};

const validateReviewResponse = (req, res, next) => {
  const response = req.body?.response;
  if (typeof response !== "string" || !response.trim() || response.length > 2000 || Object.keys(req.body || {}).some((key) => key !== "response")) return res.status(400).json({ success: false, message: "response is required and must be at most 2000 characters." });
  next();
};

const validatePagination = (req, res, next) => {
  const page = Number.parseInt(req.query.page || "1", 10);
  const limit = Number.parseInt(req.query.limit || "20", 10);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) return res.status(400).json({ success: false, message: "page must be positive and limit must be from 1 to 100." });
  req.pagination = { page, limit };
  next();
};

module.exports = { validateBookingCreate, validateBookingStatus, validatePayoutRequest, validateReviewResponse, validatePagination };
