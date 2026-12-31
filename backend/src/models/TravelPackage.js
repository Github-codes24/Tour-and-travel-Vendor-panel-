const mongoose = require("mongoose");

const travelDateSchema = new mongoose.Schema(
  {
    startDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    endDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    capacity: { type: Number, required: true, min: 1 },
    availableSeats: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const itineraryItemSchema = new mongoose.Schema(
  {
    day: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const travelPackageSchema = new mongoose.Schema(
  {
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    destination: { type: String, required: true, trim: true, index: true },
    description: { type: String, required: true, trim: true },
    duration: {
      days: { type: Number, required: true, min: 1 },
      nights: { type: Number, required: true, min: 0 },
    },
    pricePerPerson: { type: Number, required: true, min: 1 },
    currency: { type: String, default: "INR", uppercase: true, trim: true },
    itinerary: { type: [itineraryItemSchema], default: [] },
    inclusions: { type: [String], default: [] },
    images: { type: [String], default: [] },
    travelDates: { type: [travelDateSchema], default: [] },
    approvalStatus: {
      type: String,
      enum: ["pending_review", "approved", "rejected"],
      default: "pending_review",
      index: true,
    },
    publicationStatus: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
      index: true,
    },
    bookingMode: { type: String, enum: ["request", "instant"], default: "request" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

travelPackageSchema.index({ approvalStatus: 1, publicationStatus: 1, destination: 1, pricePerPerson: 1 });

module.exports = mongoose.model("TravelPackage", travelPackageSchema);
