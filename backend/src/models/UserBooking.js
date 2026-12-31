const mongoose = require("mongoose");

const travelerSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    age: { type: Number, required: true, min: 1, max: 120 },
  },
  { _id: false }
);

const userBookingSchema = new mongoose.Schema(
  {
    bookingReference: { type: String, required: true, unique: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    packageId: { type: mongoose.Schema.Types.ObjectId, ref: "TravelPackage", required: true, index: true },
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor", required: true, index: true },
    packageSnapshot: {
      title: { type: String, required: true },
      destination: { type: String, required: true },
      startDate: { type: String, required: true },
      endDate: { type: String, required: true },
      pricePerPerson: { type: Number, required: true },
      currency: { type: String, required: true, default: "INR" },
    },
    travelers: { type: [travelerSchema], required: true, validate: [(v) => v.length > 0, "At least one traveler is required"] },
    totalTravelers: { type: Number, required: true, min: 1 },
    totalAmount: { type: Number, required: true, min: 1 },
    bookingMode: { type: String, enum: ["request", "instant"], required: true },
    status: { type: String, enum: ["pending", "confirmed", "completed", "cancelled"], default: "pending", index: true },
    tripStatus: { type: String, enum: ["upcoming", "in_progress", "completed"], default: "upcoming", index: true },
    paymentStatus: { type: String, enum: ["pending", "processing", "paid", "partially_refunded", "refunded", "failed"], default: "pending", index: true },
    cancellation: {
      status: { type: String, enum: ["not_requested", "requested", "approved", "rejected"], default: "not_requested" },
      reason: { type: String, trim: true, maxlength: 500, default: "" },
      requestedAt: { type: Date, default: null },
      approvedRefundAmount: { type: Number, min: 0, default: null },
      refundStatus: { type: String, enum: ["not_requested", "requested", "processing", "completed", "failed"], default: "not_requested" },
    },
  },
  { timestamps: true }
);

userBookingSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("UserBooking", userBookingSchema);
