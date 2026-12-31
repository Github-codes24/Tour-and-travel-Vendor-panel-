const express = require("express");
const controller = require("../controllers/userPanel.controller");
const { requireUser } = require("../middlewares/userPanelAuth.middleware");

const router = express.Router();

router.get("/packages", controller.listPackages);
router.get("/packages/:packageId", controller.getPackage);

router.post("/bookings", requireUser, controller.createBooking);
router.get("/bookings", requireUser, controller.listBookings);
router.get("/bookings/:bookingId", requireUser, controller.getBooking);
router.post("/bookings/:bookingId/cancel", requireUser, controller.requestCancellation);
router.post("/bookings/:bookingId/reviews", requireUser, controller.createReview);

router.post("/bookings/:bookingId/payment-order", requireUser, controller.createPaymentOrder);
router.get("/bookings/:bookingId/payment", requireUser, controller.getPayment);
router.post("/bookings/:bookingId/refund", requireUser, controller.createRefund);
router.get("/bookings/:bookingId/refund", requireUser, controller.getRefund);
router.post("/payments/verify", requireUser, controller.verifyPayment);

module.exports = router;
