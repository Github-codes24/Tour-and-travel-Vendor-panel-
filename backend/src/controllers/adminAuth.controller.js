const adminLoginService = require("../services/adminLogin.service");
const { successResponse } = require("../utils/response");

// ADMIN REGISTRATION
exports.register = async (req, res, next) => {
    try {
        const {
            name,
            email,
            username,
            password
        } = req.body;

        const result =
            await adminLoginService.registerAdmin({
                name,
                email,
                username,
                password,
                registrationKey: req.get(
                    "x-admin-registration-key"
                )
            });

        return successResponse(
            res,
            "Admin registered successfully",
            result,
            201
        );
    } catch (error) {
        next(error);
    }
};

// ADMIN LOGIN
exports.login = async (req, res, next) => {
    try {
        const { identifier, password } = req.body;

        const result =
            await adminLoginService.loginAdmin({
                identifier,
                password
            });

        return successResponse(
            res,
            "Login successful",
            result
        );
    } catch (error) {
        next(error);
    }
};

// FORGOT PASSWORD
exports.forgotPassword = async (req, res, next) => {
    try {
        const { identifier } = req.body;

        const result =
            await adminLoginService.requestPasswordReset({
                identifier
            });

        return successResponse(
            res,
            result.message,
            {
                ...(process.env.NODE_ENV !== "production" &&
                result.resetToken
                    ? {
                          resetToken: result.resetToken,
                          expiresAt: result.expiresAt
                      }
                    : {})
            }
        );
    } catch (error) {
        next(error);
    }
};

// RESET PASSWORD
exports.resetPassword = async (req, res, next) => {
    try {
        const { token, newPassword } = req.body;

        const result =
            await adminLoginService.resetAdminPassword({
                token,
                newPassword
            });

        return successResponse(
            res,
            result.message
        );
    } catch (error) {
        next(error);
    }
};