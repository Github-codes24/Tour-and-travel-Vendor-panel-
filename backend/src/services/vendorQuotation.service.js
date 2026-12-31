
const mongoose = require("mongoose");
const VendorQuotation = require("../models/VendorQuotation");
const VendorTour = require("../models/VendorTour");

// Calculate quotation amount
const calculateQuotation = ({
  pricePerPerson,
  travelers,
  additionalCharges = {},
  discountPercentage = 0,
  taxPercentage = 0,
}) => {
  const baseAmount = pricePerPerson * travelers;

  const hotel = additionalCharges.hotel || 0;
  const transport = additionalCharges.transport || 0;
  const food = additionalCharges.food || 0;
  const sightseeing = additionalCharges.sightseeing || 0;

  const subtotal = baseAmount + hotel + transport + food + sightseeing;

  const discountAmount = subtotal * (discountPercentage / 100);
  const taxableAmount = subtotal - discountAmount;
  const taxAmount = taxableAmount * (taxPercentage / 100);
  const totalAmount = taxableAmount + taxAmount;

  return {
    baseAmount,
    subtotal,
    discountAmount,
    taxAmount,
    totalAmount,
  };
};

// Create quotation

// Create quotation
const createQuotation = async (vendorId, data) => {
  const tour = await VendorTour.findOne({
    _id: data.package,
    vendor: vendorId,
    status: "published",
  });

  if (!tour) {
    throw new Error("Published tour not found for this vendor.");
  }

  const travelDate = new Date(data.travelDate);
  const validUntil = new Date(data.validUntil);

  if (
    Number.isNaN(travelDate.getTime()) ||
    Number.isNaN(validUntil.getTime())
  ) {
    throw new Error("Please provide valid dates.");
  }

  if (travelDate <= new Date()) {
    throw new Error("Travel date must be in the future.");
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const validityDate = new Date(validUntil);
  validityDate.setHours(0, 0, 0, 0);

  if (validityDate < today) {
    throw new Error("Quotation validity date cannot be in the past.");
  }

  if (data.travelers > tour.capacity) {
    throw new Error("Travelers cannot exceed tour capacity.");
  }

  const pricePerPerson = tour.pricePerPerson;
  const quotationNumber = `QT-${Date.now()}`;

  const amounts = calculateQuotation({
    pricePerPerson,
    travelers: data.travelers,
    additionalCharges: data.additionalCharges,
    discountPercentage: data.discountPercentage,
    taxPercentage: data.taxPercentage,
  });

  return VendorQuotation.create({
    quotationNumber,
    vendor: vendorId,
    enquiry: data.enquiry || null,
    customer: data.customer || null,
    customerName: data.customerName,
    customerEmail: data.customerEmail,
    customerPhone: data.customerPhone,
    package: tour._id,
    packageName: tour.title,
    travelDate,
    travelers: data.travelers,
    validUntil,
    pricePerPerson,
    additionalCharges: data.additionalCharges,
    discountPercentage: data.discountPercentage,
    taxPercentage: data.taxPercentage,
    ...amounts,
    status: "draft",
  });
};


// Get all quotations
const listQuotations = async (vendorId, filters = {}) => {
  const query = { vendor: vendorId };

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.search) {
    query.$or = [
      { quotationNumber: { $regex: filters.search, $options: "i" } },
      { customerName: { $regex: filters.search, $options: "i" } },
      { packageName: { $regex: filters.search, $options: "i" } },
    ];
  }

  return VendorQuotation.find(query)
    .sort({ createdAt: -1 })
    .lean();
};

// Get quotation statistics
const getQuotationStats = async (vendorId) => {
  const stats = await VendorQuotation.aggregate([
    {
      $match: {
        vendor: new mongoose.Types.ObjectId(vendorId),
      },
    },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
      },
    },
  ]);

  const result = {
    total: 0,
    draft: 0,
    sent: 0,
    accepted: 0,
    rejected: 0,
    expired: 0,
    converted: 0,
  };

  stats.forEach((item) => {
    result[item._id] = item.count;
    result.total += item.count;
  });

  return result;
};

// Update quotation status
const updateQuotationStatus = async (vendorId, quotationId, status) => {
  const allowedStatuses = [
    "draft",
    "sent",
    "accepted",
    "rejected",
    "expired",
    "converted",
  ];

  if (!allowedStatuses.includes(status)) {
    throw new Error("Invalid quotation status.");
  }

  return VendorQuotation.findOneAndUpdate(
    {
      _id: quotationId,
      vendor: vendorId,
    },
    { status },
    { new: true, runValidators: true }
  );
};

// Update quotation details

// Update quotation details
const updateQuotation = async (vendorId, quotationId, data) => {
  const quotation = await VendorQuotation.findOne({
    _id: quotationId,
    vendor: vendorId,
  });

  if (!quotation) {
    return null;
  }

  const travelDate = new Date(
    data.travelDate !== undefined
      ? data.travelDate
      : quotation.travelDate
  );

  const validUntil = new Date(
    data.validUntil !== undefined
      ? data.validUntil
      : quotation.validUntil
  );

  if (
    Number.isNaN(travelDate.getTime()) ||
    Number.isNaN(validUntil.getTime())
  ) {
    throw new Error("Please provide valid dates.");
  }

  if (travelDate <= new Date()) {
    throw new Error("Travel date must be in the future.");
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const validityDate = new Date(validUntil);
  validityDate.setHours(0, 0, 0, 0);

  if (validityDate < today) {
    throw new Error("Quotation validity date cannot be in the past.");
  }

  const tour = await VendorTour.findOne({
    _id: quotation.package,
    vendor: vendorId,
    status: "published",
  });

  if (!tour) {
    throw new Error("Published tour not found for this vendor.");
  }

  const travelers =
    data.travelers !== undefined
      ? data.travelers
      : quotation.travelers;

  if (travelers > tour.capacity) {
    throw new Error("Travelers cannot exceed tour capacity.");
  }

  const allowedFields = [
    "customerName",
    "customerEmail",
    "customerPhone",
    "additionalCharges",
    "discountPercentage",
    "taxPercentage",
  ];

  allowedFields.forEach((field) => {
    if (data[field] !== undefined) {
      quotation[field] = data[field];
    }
  });

  quotation.travelDate = travelDate;
  quotation.validUntil = validUntil;
  quotation.travelers = travelers;

  const amounts = calculateQuotation({
    pricePerPerson: quotation.pricePerPerson,
    travelers: quotation.travelers,
    additionalCharges: quotation.additionalCharges,
    discountPercentage: quotation.discountPercentage,
    taxPercentage: quotation.taxPercentage,
  });

  Object.assign(quotation, amounts);

  return quotation.save();
};
// Delete quotation
const deleteQuotation = async (vendorId, quotationId) => {
  return VendorQuotation.findOneAndDelete({
    _id: quotationId,
    vendor: vendorId,
  });
};

// Get quotation details
const getQuotation = async (vendorId, quotationId) => {
  return VendorQuotation.findOne({
    _id: quotationId,
    vendor: vendorId,
  }).lean();
};

module.exports = {
  calculateQuotation,
  createQuotation,
  listQuotations,
  getQuotation,
  getQuotationStats,
  updateQuotationStatus,
  updateQuotation,
  deleteQuotation,
};


