const crypto = require("crypto");
const mongoose = require("mongoose");
const TravelPackage = require("../models/TravelPackage");
const UserBooking = require("../models/UserBooking");
const UserReview = require("../models/UserReview");

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const isObjectId = (value) => mongoose.isValidObjectId(value);
const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

exports.listPackages = async (query) => {
  const filter = { approvalStatus: "approved", publicationStatus: "published", isActive: true };
  if (query.destination) filter.destination = { $regex: escapeRegExp(String(query.destination).trim()), $options: "i" };
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const minPrice = query.minPrice === undefined ? undefined : Number(query.minPrice);
    const maxPrice = query.maxPrice === undefined ? undefined : Number(query.maxPrice);
    if ((minPrice !== undefined && (!Number.isFinite(minPrice) || minPrice < 0)) || (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice < 0)) || (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice)) {
      throw fail("Provide a valid price range");
    }
    filter.pricePerPerson = {};
    if (minPrice !== undefined) filter.pricePerPerson.$gte = minPrice;
    if (maxPrice !== undefined) filter.pricePerPerson.$lte = maxPrice;
  }
  if (query.date) filter.travelDates = { $elemMatch: { startDate: String(query.date), availableSeats: { $gt: 0 } } };
  const travelers = Number.parseInt(query.travelers, 10);
  if (Number.isInteger(travelers) && travelers > 0) {
    const availableMatch = { availableSeats: { $gte: travelers } };
    if (query.date) availableMatch.startDate = String(query.date);
    filter.travelDates = { $elemMatch: availableMatch };
  }

  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 12));
  const [items, total] = await Promise.all([
    TravelPackage.find(filter)
      .select("title destination description duration pricePerPerson currency itinerary inclusions images travelDates bookingMode createdAt updatedAt")
      .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    TravelPackage.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

exports.getPackage = async (id) => {
  if (!isObjectId(id)) throw fail("Package not found", 404);
  const item = await TravelPackage.findOne({ _id: id, approvalStatus: "approved", publicationStatus: "published", isActive: true })
    .select("title destination description duration pricePerPerson currency itinerary inclusions images travelDates bookingMode createdAt updatedAt")
    .lean();
  if (!item) throw fail("Package not found", 404);
  const reviews = await UserReview.aggregate([
    { $match: { packageId: item._id } },
    { $group: { _id: null, averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
  ]);
  const recentReviews = await UserReview.find({ packageId: item._id })
    .select("rating comment createdAt userId")
    .populate("userId", "fullName")
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();
  return { ...item, rating: reviews[0]?.averageRating || 0, reviewCount: reviews[0]?.reviewCount || 0, recentReviews };
};

exports.createBooking = async (userId, input) => {
  const { packageId, travelDate, travelers } = input || {};
  if (!isObjectId(packageId)) throw fail("A valid packageId is required");
  if (typeof travelDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) throw fail("travelDate must use YYYY-MM-DD format");
  if (!Array.isArray(travelers) || travelers.length < 1 || travelers.length > 20) throw fail("Provide between 1 and 20 travelers");
  for (const traveler of travelers) {
    if (typeof traveler?.fullName !== "string" || traveler.fullName.trim().length < 2 || traveler.fullName.trim().length > 100) throw fail("Each traveler needs a valid fullName");
    if (!Number.isInteger(Number(traveler.age)) || Number(traveler.age) < 1 || Number(traveler.age) > 120) throw fail("Each traveler needs a valid age");
  }

  const pkg = await TravelPackage.findOne({ _id: packageId, approvalStatus: "approved", publicationStatus: "published", isActive: true }).lean();
  if (!pkg) throw fail("Package not found or not available for booking", 404);
  const departure = pkg.travelDates.find((entry) => entry.startDate === travelDate);
  if (!departure || departure.endDate < travelDate) throw fail("Selected travel date is not available", 409);
  const startOfToday = new Date().toISOString().slice(0, 10);
  if (travelDate < startOfToday) throw fail("Travel date must be today or in the future");

  const totalTravelers = travelers.length;
  const pricePerPerson = Number(pkg.pricePerPerson);
  const totalAmount = Math.round(pricePerPerson * totalTravelers * 100) / 100;
  if (!Number.isFinite(totalAmount) || totalAmount <= 0 || totalAmount * 100 > Number.MAX_SAFE_INTEGER) throw fail("Package price is invalid", 409);

  const reserved = await TravelPackage.findOneAndUpdate(
    { _id: pkg._id, approvalStatus: "approved", publicationStatus: "published", isActive: true, travelDates: { $elemMatch: { startDate: travelDate, endDate: { $gte: travelDate }, availableSeats: { $gte: totalTravelers } } } },
    { $inc: { "travelDates.$.availableSeats": -totalTravelers } },
    { new: true }
  );
  if (!reserved) throw fail("Not enough seats remain for this date", 409);

  try {
    return await UserBooking.create({
      bookingReference: `BK-${crypto.randomBytes(6).toString("hex").toUpperCase()}`,
      userId,
      packageId: pkg._id,
      vendorId: pkg.vendorId,
      packageSnapshot: { title: pkg.title, destination: pkg.destination, startDate: departure.startDate, endDate: departure.endDate, pricePerPerson, currency: pkg.currency || "INR" },
      travelers: travelers.map((traveler) => ({ fullName: traveler.fullName.trim(), age: Number(traveler.age) })),
      totalTravelers,
      totalAmount,
      bookingMode: pkg.bookingMode || "request",
      status: "pending",
      paymentStatus: "pending",
    });
  } catch (error) {
    await TravelPackage.updateOne({ _id: pkg._id, "travelDates.startDate": travelDate }, { $inc: { "travelDates.$.availableSeats": totalTravelers } });
    throw error;
  }
};

exports.listBookings = async (userId, query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 12));
  const filter = { userId };
  if (["pending", "confirmed", "completed", "cancelled"].includes(query.status)) filter.status = query.status;
  const [items, total] = await Promise.all([
    UserBooking.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    UserBooking.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

exports.getBooking = async (userId, id) => {
  if (!isObjectId(id)) throw fail("Booking not found", 404);
  const booking = await UserBooking.findOne({ _id: id, userId }).populate("packageId", "title destination description duration itinerary inclusions images travelDates").lean();
  if (!booking) throw fail("Booking not found", 404);
  const review = await UserReview.findOne({ bookingId: booking._id }).lean();
  return { ...booking, review };
};

exports.requestCancellation = async (userId, id, reason) => {
  if (!isObjectId(id)) throw fail("Booking not found", 404);
  const booking = await UserBooking.findOne({ _id: id, userId });
  if (!booking) throw fail("Booking not found", 404);
  if (["completed", "cancelled"].includes(booking.status)) throw fail("This booking can no longer be cancelled", 409);
  if (booking.cancellation?.status === "requested") throw fail("Cancellation request is already pending", 409);
  if (booking.packageSnapshot.startDate < new Date().toISOString().slice(0, 10)) throw fail("A trip that has already started cannot be cancelled", 409);
  booking.cancellation = { status: "requested", reason: String(reason || "").trim().slice(0, 500), requestedAt: new Date(), refundStatus: booking.paymentStatus === "paid" ? "requested" : "not_requested" };
  await booking.save();
  return booking;
};

exports.createReview = async (userId, bookingId, input) => {
  if (!isObjectId(bookingId)) throw fail("Booking not found", 404);
  const rating = Number(input?.rating);
  const comment = typeof input?.comment === "string" ? input.comment.trim() : "";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw fail("rating must be an integer from 1 to 5");
  if (comment.length > 2000) throw fail("comment cannot exceed 2000 characters");
  const booking = await UserBooking.findOne({ _id: bookingId, userId });
  if (!booking) throw fail("Booking not found", 404);
  if (booking.status !== "completed" && booking.tripStatus !== "completed") throw fail("A review can be submitted after the trip is completed", 409);
  try {
    return await UserReview.create({ bookingId: booking._id, packageId: booking.packageId, userId, rating, comment });
  } catch (error) {
    if (error.code === 11000) throw fail("A review has already been submitted for this booking", 409);
    throw error;
  }
};
