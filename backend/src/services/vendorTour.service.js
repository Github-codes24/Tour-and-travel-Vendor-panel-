const mongoose = require("mongoose");
const VendorTour = require("../models/VendorTour");

const editableFields = [
  "title",
  "description",
  "destination",
  "durationDays",
  "pricePerPerson",
  "capacity",
  "inclusions",
  "status",
];

const notFound = () => {
  const error = new Error("Tour not found.");
  error.statusCode = 404;
  return error;
};

const findOwnedTour = async (vendorId, tourId) => {
  if (!mongoose.isValidObjectId(tourId)) throw notFound();
  const tour = await VendorTour.findOne({ _id: tourId, vendor: vendorId });
  if (!tour) throw notFound();
  return tour;
};

const createTour = (vendorId, input) =>
  VendorTour.create({
    vendor: vendorId,
    ...Object.fromEntries(editableFields.filter((field) => input[field] !== undefined).map((field) => [field, input[field]])),
  });

const listTours = async (vendorId, { status, page = 1, limit = 20 }) => {
  const filter = { vendor: vendorId };
  if (status) filter.status = status;
  const [items, total] = await Promise.all([
    VendorTour.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    VendorTour.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

const getTour = (vendorId, tourId) => findOwnedTour(vendorId, tourId);

const updateTour = async (vendorId, tourId, input) => {
  const tour = await findOwnedTour(vendorId, tourId);
  for (const field of editableFields) {
    if (input[field] !== undefined) tour[field] = input[field];
  }
  await tour.save();
  return tour;
};

const deleteTour = async (vendorId, tourId) => {
  const tour = await findOwnedTour(vendorId, tourId);
  await tour.deleteOne();
};

module.exports = { createTour, listTours, getTour, updateTour, deleteTour };
