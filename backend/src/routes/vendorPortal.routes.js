const express = require("express");
const vendorAuth = require("../middlewares/vendorAuth.middleware");
const controller = require("../controllers/vendorPortal.controller");
const {
  validateBookingCreate,
  validateBookingStatus,
  validatePayoutRequest,
  validateReviewResponse,
  validatePagination,
} = require("../validators/vendorPortal.validator");

const router = express.Router();
router.use(vendorAuth);

router.get("/dashboard", controller.dashboard);
router.post("/bookings", validateBookingCreate, controller.createBooking);
router.get("/bookings", validatePagination, controller.listBookings);
router.get("/bookings/:bookingId", controller.getBooking);
router.patch("/bookings/:bookingId/status", validateBookingStatus, controller.updateBookingStatus);
router.get("/payments", validatePagination, controller.listPayments);
router.post("/payouts/request", validatePayoutRequest, controller.requestPayout);
router.get("/payouts/summary", controller.payoutSummary);
router.get("/payouts", validatePagination, controller.listPayouts);
router.get("/reviews", validatePagination, controller.listReviews);
router.patch("/reviews/:reviewId/response", validateReviewResponse, controller.respondToReview);

module.exports = router;
