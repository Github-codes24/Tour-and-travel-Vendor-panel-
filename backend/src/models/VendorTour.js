const mongoose = require("mongoose");

const vendorTourSchema = new mongoose.Schema(
  {
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    destination: { type: String, required: true, trim: true, maxlength: 160 },
    durationDays: { type: Number, required: true, min: 1, max: 365 },
    pricePerPerson: { type: Number, required: true, min: 0 },
    capacity: { type: Number, required: true, min: 1 },
    inclusions: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
    },
  },
  { timestamps: true }
);

vendorTourSchema.index({ vendor: 1, createdAt: -1 });

module.exports = mongoose.model("VendorTour", vendorTourSchema);
