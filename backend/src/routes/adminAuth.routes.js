const express = require("express");
const rateLimit = require("express-rate-limit");

const router = express.Router();

const adminAuthController = require("../controllers/adminAuth.controller");

const {
    validateAdminRegistration,
    validateAdminLogin,
    validateForgotPassword,
    validateResetPassword,
    validateRequest
} = require("../validators/adminAuth.validator");

// ========================================
// RATE LIMITERS
// ========================================

// Registration Rate Limiter
const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many registration attempts. Please try again later."
    }
});

// Login Rate Limiter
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

// Forgot Password Rate Limiter
const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many password reset requests. Please try again later."
    }
});

// Reset Password Rate Limiter
const resetPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many reset attempts. Please try again later."
    }
});

// ========================================
// ADMIN REGISTRATION API
// POST /api/v1/admin/auth/register
// ========================================

router.post(
    "/register",
    registerLimiter,
    validateAdminRegistration,
    validateRequest,
    adminAuthController.register
);

// ========================================
// ADMIN LOGIN API
// POST /api/v1/admin/auth/login
// ========================================

router.post(
    "/login",
    loginLimiter,
    validateAdminLogin,
    validateRequest,
    adminAuthController.login
);

// ========================================
// ADMIN FORGOT PASSWORD API
// POST /api/v1/admin/auth/forgot-password
// ========================================

router.post(
    "/forgot-password",
    forgotPasswordLimiter,
    validateForgotPassword,
    validateRequest,
    adminAuthController.forgotPassword
);

// ========================================
// ADMIN RESET PASSWORD API
// POST /api/v1/admin/auth/reset-password
// ========================================

router.post(
    "/reset-password",
    resetPasswordLimiter,
    validateResetPassword,
    validateRequest,
    adminAuthController.resetPassword
);

// ========================================
// EXPORT ROUTER
// ========================================

module.exports = router;