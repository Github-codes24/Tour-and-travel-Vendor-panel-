const mongoose = require("mongoose");

const userRefundSchema = new mongoose.Schema(
  {
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "UserBooking", required: true, unique: true, index: true },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "UserPayment", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    razorpayPaymentId: { type: String, required: true, index: true },
    razorpayRefundId: { type: String, unique: true, sparse: true, default: undefined },
    idempotencyKey: { type: String, required: true, unique: true },
    amountPaise: { type: Number, required: true, min: 100 },
    currency: { type: String, required: true, default: "INR" },
    status: { type: String, enum: ["processing", "completed", "failed"], default: "processing", index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("UserRefund", userRefundSchema);
