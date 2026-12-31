const mongoose = require("mongoose");
const Call = require("../models/Call");
const Enquiry = require("../models/Enquiry");

// Create Call Record
const createCall = async (enquiryId, adminId, data = {}) => {
  if (!mongoose.isValidObjectId(enquiryId)) {
    return null;
  }

  const enquiry = await Enquiry.findById(enquiryId);

  if (!enquiry) {
    return null;
  }

  return Call.create({
    enquiry: enquiry._id,
    calledBy: adminId || null,
    customerName: enquiry.customerName,
    customerPhone: enquiry.customerPhone,
    callStatus: "pending",
    notes: data.notes || "",
    followUpDate: data.followUpDate || null,
  });
};

// Get All Call History
const listCalls = async (filters = {}) => {
  const query = {};

  if (filters.callStatus) {
    query.callStatus = filters.callStatus;
  }

  if (filters.enquiryId) {
    query.enquiry = filters.enquiryId;
  }

  return Call.find(query)
    .populate("enquiry", "destination customerEmail")
    .populate("calledBy", "name email")
    .sort({ createdAt: -1 })
    .lean();
};

// Get Single Call
const getCall = async (callId) => {
  if (!mongoose.isValidObjectId(callId)) {
    return null;
  }

  return Call.findById(callId)
    .populate("enquiry")
    .populate("calledBy", "name email")
    .lean();
};

// Update Call Details
const updateCall = async (callId, data) => {
  if (!mongoose.isValidObjectId(callId)) {
    return null;
  }

  const allowedFields = [
    "callStatus",
    "notes",
    "followUpDate",
  ];

  const updates = {};

  allowedFields.forEach((field) => {
    if (data[field] !== undefined) {
      updates[field] = data[field];
    }
  });

  return Call.findByIdAndUpdate(
    callId,
    { $set: updates },
    { new: true, runValidators: true }
  );
};

// Delete Call Record
const deleteCall = async (callId) => {
  if (!mongoose.isValidObjectId(callId)) {
    return null;
  }

  return Call.findByIdAndDelete(callId);
};
// Create Call Record for Vendor
const createVendorCall = async (enquiryId, vendorId, data = {}) => {
  if (
    !mongoose.isValidObjectId(enquiryId) ||
    !mongoose.isValidObjectId(vendorId)
  ) {
    return null;
  }

  const enquiry = await Enquiry.findOne({
    _id: enquiryId,
    vendor: vendorId,
  });

  if (!enquiry) {
    return null;
  }

  return Call.create({
    enquiry: enquiry._id,
    calledByVendor: vendorId,
    customerName: enquiry.customerName,
    customerPhone: enquiry.customerPhone,
    callStatus: "pending",
    notes: data.notes || "",
    followUpDate: data.followUpDate || null,
  });
};

// Get Vendor Call History
const listVendorCalls = async (vendorId, filters = {}) => {
  const query = { calledByVendor: vendorId };

  if (filters.callStatus) {
    query.callStatus = filters.callStatus;
  }

  if (filters.enquiryId) {
    query.enquiry = filters.enquiryId;
  }

  return Call.find(query)
    .populate("enquiry", "destination customerEmail")
    .populate("calledByVendor", "name email")
    .sort({ createdAt: -1 })
    .lean();
};

module.exports = {
  createCall,
  listCalls,
  getCall,
  updateCall,
  deleteCall,

  // Vendor Calling Functions
  createVendorCall,
  listVendorCalls,
};