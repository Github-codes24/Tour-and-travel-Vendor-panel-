const validateBookingCreate = (req, res, next) => {
  const body = req.body || {};
  if (Object.keys(body).some((key) => !["tourId", "travelDate", "travelers", "notes"].includes(key))) return res.status(400).json({ success: false, message: "Request contains unsupported fields." });
  if (typeof body.tourId !== "string" || !Number.isInteger(body.travelers) || body.travelers < 1 || body.travelers > 100) return res.status(400).json({ success: false, message: "tourId and travelers (1–100) are required." });
  if (body.travelDate !== undefined && Number.isNaN(Date.parse(body.travelDate))) return res.status(400).json({ success: false, message: "travelDate must be a valid date." });
  if (body.notes !== undefined && (typeof body.notes !== "string" || body.notes.length > 2000)) return res.status(400).json({ success: false, message: "notes must be at most 2000 characters." });
  next();
};

const validateReview = (req, res, next) => {
  const body = req.body || {};
  if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) return res.status(400).json({ success: false, message: "rating must be an integer from 1 to 5." });
  if (body.comment !== undefined && (typeof body.comment !== "string" || body.comment.length > 3000)) return res.status(400).json({ success: false, message: "comment must be at most 3000 characters." });
  if (Object.keys(body).some((key) => !["rating", "comment"].includes(key))) return res.status(400).json({ success: false, message: "Request contains unsupported fields." });
  next();
};

const validatePaymentVerification = (req, res, next) => {
  const body = req.body || {};
  const fields = ["razorpay_order_id", "razorpay_payment_id", "razorpay_signature"];
  if (Object.keys(body).length !== fields.length || fields.some((field) => typeof body[field] !== "string" || !body[field].trim())) {
    return res.status(400).json({ success: false, message: "razorpay_order_id, razorpay_payment_id and razorpay_signature are required." });
  }
  if (!/^[a-f0-9]{64}$/i.test(body.razorpay_signature)) return res.status(400).json({ success: false, message: "razorpay_signature format is invalid." });
  next();
};

module.exports = { validateBookingCreate, validateReview, validatePaymentVerification };
