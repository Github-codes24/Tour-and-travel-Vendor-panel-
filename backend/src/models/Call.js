const mongoose = require("mongoose");

const callSchema = new mongoose.Schema(
  {
    enquiry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Enquiry",
      required: true,
      index: true,
    },

    calledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
    calledByVendor: {
     type: mongoose.Schema.Types.ObjectId,
     ref: "Vendor",
     default: null,
    },

    customerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    customerPhone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 32,
    },

    callStatus: {
      type: String,
      enum: ["pending", "completed", "missed"],
      default: "pending",
      index: true,
    },

    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    followUpDate: {
      type: Date,
      default: null,
    },

    calledAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

callSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Call", callSchema);