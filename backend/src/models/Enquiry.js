const mongoose = require("mongoose");

const enquirySchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
vendor: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Vendor",
  default: null,
  index: true,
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
      required: true,
      trim: true,
      maxlength: 32,
    },

    destination: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },

    travelDate: {
      type: Date,
      default: null,
    },

    travelers: {
      type: Number,
      required: true,
      min: 1,
    },

    message: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    status: {
      type: String,
      enum: [
        "new",
        "contacted",
        "follow_up",
        "converted",
        "rejected",
      ],
      default: "new",
      index: true,
    },

    followUpDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

enquirySchema.index({ customerPhone: 1 });
enquirySchema.index({ createdAt: -1 });

module.exports = mongoose.model("Enquiry", enquirySchema);