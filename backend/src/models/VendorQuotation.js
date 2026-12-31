
const mongoose = require("mongoose");

const vendorQuotationSchema = new mongoose.Schema(
  {
    quotationNumber: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },

    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },

    enquiry: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    customerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      default: "",
    },

    customerPhone: {
      type: String,
      trim: true,
      maxlength: 32,
      default: "",
    },

    package: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "VendorTour",
  required: true,
},

    packageName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },

    travelDate: {
      type: Date,
      required: true,
    },

    travelers: {
      type: Number,
      required: true,
      min: 1,
    },

    validUntil: {
      type: Date,
      required: true,
    },

    pricePerPerson: {
      type: Number,
      required: true,
      min: 0,
    },

    additionalCharges: {
      hotel: { type: Number, default: 0, min: 0 },
      transport: { type: Number, default: 0, min: 0 },
      food: { type: Number, default: 0, min: 0 },
      sightseeing: { type: Number, default: 0, min: 0 },
    },

    discountPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    taxPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    baseAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      uppercase: true,
      trim: true,
      default: "INR",
      maxlength: 3,
    },

    status: {
      type: String,
      enum: [
        "draft",
        "sent",
        "accepted",
        "rejected",
        "expired",
        "converted",
      ],
      default: "draft",
      index: true,
    },
  },
  { timestamps: true }
);

vendorQuotationSchema.index({ vendor: 1, createdAt: -1 });

module.exports = mongoose.model(
  "VendorQuotation",
  vendorQuotationSchema
);


