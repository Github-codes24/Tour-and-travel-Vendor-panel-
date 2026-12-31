const express = require("express");
const controller = require("../controllers/customerTravel.controller");
const userSession = require("../middlewares/userSession.middleware");
const { validateBookingCreate, validateReview, validatePaymentVerification } = require("../validators/customerTravel.validator");

const router = express.Router();
router.get("/tours", controller.listTours);
router.post("/bookings", userSession, validateBookingCreate, controller.createBooking);
router.get("/bookings", userSession, controller.listBookings);
router.get("/bookings/:bookingId", userSession, controller.getBooking);
router.post("/bookings/:bookingId/payment-order", userSession, controller.createPaymentOrder);
router.post("/bookings/:bookingId/payment-verification", userSession, validatePaymentVerification, controller.verifyPayment);
router.post("/bookings/:bookingId/review", userSession, validateReview, controller.createReview);

module.exports = router;
