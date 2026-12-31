const mongoose = require("mongoose");

const vendorReviewSchema = new mongoose.Schema(
  {
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor", required: true, index: true },
    tour: { type: mongoose.Schema.Types.ObjectId, ref: "VendorTour", default: null },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "VendorBooking", required: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 3000, default: "" },
    response: { type: String, trim: true, maxlength: 2000, default: "" },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

vendorReviewSchema.index({ vendor: 1, createdAt: -1 });
vendorReviewSchema.index({ booking: 1, reviewedBy: 1 }, { unique: true });
module.exports = mongoose.model("VendorReview", vendorReviewSchema);
