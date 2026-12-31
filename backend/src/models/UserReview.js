const mongoose = require("mongoose");

const userReviewSchema = new mongoose.Schema(
  {
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "UserBooking", required: true, unique: true },
    packageId: { type: mongoose.Schema.Types.ObjectId, ref: "TravelPackage", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 2000, default: "" },
  },
  { timestamps: true }
);

userReviewSchema.index({ packageId: 1, createdAt: -1 });

module.exports = mongoose.model("UserReview", userReviewSchema);
