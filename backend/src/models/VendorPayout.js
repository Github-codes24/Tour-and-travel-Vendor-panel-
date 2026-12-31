const mongoose = require("mongoose");

const vendorPayoutSchema = new mongoose.Schema(
  {
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor", required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, uppercase: true, trim: true, default: "INR", maxlength: 3 },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    status: {
      type: String,
      enum: ["requested", "processing", "paid", "rejected", "reversed"],
      default: "requested",
      index: true,
    },
    reference: { type: String, trim: true, maxlength: 120, default: "" },
    adminNote: { type: String, trim: true, maxlength: 500, default: "" },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    razorpayPayoutId: { type: String, default: "", index: true },
    payoutIdempotencyKey: { type: String, default: "" },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

vendorPayoutSchema.index({ vendor: 1, createdAt: -1 });
module.exports = mongoose.model("VendorPayout", vendorPayoutSchema);
