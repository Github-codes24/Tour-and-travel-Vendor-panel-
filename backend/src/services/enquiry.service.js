const mongoose = require("mongoose");
const Enquiry = require("../models/Enquiry");


const createEnquiry = async (
  data,
  customerId = null,
  vendorId = null
) => {
  return Enquiry.create({
    customer: customerId,
    vendor: vendorId,
    customerName: data.customerName,
    customerEmail: data.customerEmail,
    customerPhone: data.customerPhone,
    destination: data.destination,
    travelDate: data.travelDate || null,
    travelers: data.travelers,
    message: data.message || "",
    status: "new",
  });
};
// Get All Enquiries
const listEnquiries = async (filters = {}) => {
  const query = {};

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.search) {
    query.$or = [
      { customerName: { $regex: filters.search, $options: "i" } },
      { customerPhone: { $regex: filters.search, $options: "i" } },
      { destination: { $regex: filters.search, $options: "i" } },
    ];
  }

  return Enquiry.find(query)
    .populate("customer", "fullName mobileNumber")
    .sort({ createdAt: -1 })
    .lean();
};

// Get Single Enquiry
const getEnquiry = async (enquiryId) => {
  if (!mongoose.isValidObjectId(enquiryId)) {
    return null;
  }

  return Enquiry.findById(enquiryId)
    .populate("customer", "fullName mobileNumber")
    .lean();
};

// Update Enquiry
const updateEnquiry = async (enquiryId, data) => {
  if (!mongoose.isValidObjectId(enquiryId)) {
    return null;
  }

  const allowedFields = [
    "customerName",
    "customerEmail",
    "customerPhone",
    "destination",
    "travelDate",
    "travelers",
    "message",
    "status",
    "followUpDate",
  ];

  const updates = {};

  allowedFields.forEach((field) => {
    if (data[field] !== undefined) {
      updates[field] = data[field];
    }
  });

  return Enquiry.findByIdAndUpdate(
    enquiryId,
    { $set: updates },
    { new: true, runValidators: true }
  );
};

// Delete Enquiry
const deleteEnquiry = async (enquiryId) => {
  if (!mongoose.isValidObjectId(enquiryId)) {
    return null;
  }

  return Enquiry.findByIdAndDelete(enquiryId);
};

// Enquiry Statistics
const getEnquiryStats = async () => {
  const stats = await Enquiry.aggregate([
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
      },
    },
  ]);

  const result = {
    total: 0,
    new: 0,
    contacted: 0,
    follow_up: 0,
    converted: 0,
    rejected: 0,
  };

  stats.forEach((item) => {
    result[item._id] = item.count;
    result.total += item.count;
  });

  return result;
};
// Get Vendor's Enquiries
const listVendorEnquiries = async (vendorId, filters = {}) => {
  const query = { vendor: vendorId };

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.search) {
    query.$or = [
      { customerName: { $regex: filters.search, $options: "i" } },
      { customerPhone: { $regex: filters.search, $options: "i" } },
      { destination: { $regex: filters.search, $options: "i" } },
    ];
  }

  return Enquiry.find(query)
    .populate("customer", "fullName mobileNumber")
    .sort({ createdAt: -1 })
    .lean();
};

// Get Single Vendor Enquiry
const getVendorEnquiry = async (enquiryId, vendorId) => {
  if (!mongoose.isValidObjectId(enquiryId)) {
    return null;
  }

  return Enquiry.findOne({
    _id: enquiryId,
    vendor: vendorId,
  })
    .populate("customer", "fullName mobileNumber")
    .lean();
};

// Update Vendor Enquiry
const updateVendorEnquiry = async (enquiryId, vendorId, data) => {
  if (!mongoose.isValidObjectId(enquiryId)) {
    return null;
  }

  const allowedFields = [
    "status",
    "followUpDate",
    "message",
  ];

  const updates = {};

  allowedFields.forEach((field) => {
    if (data[field] !== undefined) {
      updates[field] = data[field];
    }
  });

  return Enquiry.findOneAndUpdate(
    { _id: enquiryId, vendor: vendorId },
    { $set: updates },
    { new: true, runValidators: true }
  );
};

module.exports = {
  createEnquiry,
  listEnquiries,
  getEnquiry,
  updateEnquiry,
  deleteEnquiry,
  getEnquiryStats,

  // Vendor Enquiry Functions
  listVendorEnquiries,
  getVendorEnquiry,
  updateVendorEnquiry,
};