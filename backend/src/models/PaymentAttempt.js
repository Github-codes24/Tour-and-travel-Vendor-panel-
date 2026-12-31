const mongoose = require("mongoose");

const paymentAttemptSchema = new mongoose.Schema({
  booking: { type: mongoose.Schema.Types.ObjectId, ref: "VendorBooking", required: true, index: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  vendor: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor", required: true, index: true },
  razorpayOrderId: { type: String, required: true, unique: true },
  razorpayPaymentId: { type: String, default: "", index: true },
  amount: { type: Number, required: true },
  currency: { type: String, required: true, default: "INR" },
  status: { type: String, enum: ["created", "authorized", "captured", "failed"], default: "created", index: true },
  paidAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.model("PaymentAttempt", paymentAttemptSchema);
