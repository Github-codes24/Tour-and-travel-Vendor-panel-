const mongoose = require("mongoose");

const vendorBookingSchema = new mongoose.Schema(
  {
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor", required: true, index: true },
    tour: { type: mongoose.Schema.Types.ObjectId, ref: "VendorTour", default: null },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    customerEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
    customerPhone: { type: String, trim: true, maxlength: 32, default: "" },
    destination: { type: String, required: true, trim: true, maxlength: 160 },
    travelDate: { type: Date, default: null },
    travelers: { type: Number, required: true, min: 1 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, uppercase: true, trim: true, default: "INR", maxlength: 3 },
    paymentStatus: { type: String, enum: ["unpaid", "paid", "refunded"], default: "unpaid", index: true },
    notes: { type: String, trim: true, maxlength: 2000, default: "" },
    status: {
      type: String,
      enum: ["inquiry", "confirmed", "cancelled", "completed"],
      default: "inquiry",
      index: true,
    },
  },
  { timestamps: true }
);

vendorBookingSchema.index({ vendor: 1, createdAt: -1 });
module.exports = mongoose.model("VendorBooking", vendorBookingSchema);
