const express = require("express");
const rateLimit = require("express-rate-limit");

const controller = require("../controllers/userAuth.controller");

const router = express.Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many login attempts. Please try again later."
    }
});
const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many reset attempts. Please try again later.",
    },
});

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
});

const verifyOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

router.post("/send-otp", otpLimiter, controller.sendOtp);
router.post("/verify-otp", verifyOtpLimiter, controller.verifyOtp);
 router.post("/register", controller.register);

router.post(
    "/login",
    loginLimiter,
    controller.userLogin
);

router.post(
    "/forgot-password",
    forgotPasswordLimiter,
    controller.forgotPassword
);

router.post(
    "/reset-password",
    forgotPasswordLimiter,
    controller.resetPassword
);
module.exports = router;