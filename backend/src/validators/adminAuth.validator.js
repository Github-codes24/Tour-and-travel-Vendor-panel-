const {
    body,
    validationResult
} = require("express-validator");

const isValidIdentifier = (value) => {
    if (typeof value !== "string") {
        return false;
    }

    const identifier = value.trim();

    const isEmail =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);

    const isIndianMobile = /^[6-9]\d{9}$/.test(identifier);

    const isAdminId =
        /^[A-Za-z0-9_-]{3,50}$/.test(identifier);

    return isEmail || isIndianMobile || isAdminId;
};

// REGISTRATION VALIDATION
exports.validateAdminRegistration = [
    body("name")
        .isString()
        .withMessage("Name must be a string")
        .bail()
        .trim()
        .notEmpty()
        .withMessage("Name is required")
        .bail()
        .isLength({ min: 2, max: 80 })
        .withMessage(
            "Name must be between 2 and 80 characters"
        )
        .bail()
        .matches(/^[\p{L}\p{M} .'-]+$/u)
        .withMessage("Name contains invalid characters"),

    body("email")
        .isString()
        .withMessage("Email must be a string")
        .bail()
        .trim()
        .notEmpty()
        .withMessage("Email is required")
        .bail()
        .isLength({ max: 254 })
        .withMessage("Email is too long")
        .bail()
        .isEmail()
        .withMessage("Enter a valid email address")
        .bail()
        .normalizeEmail(),

    body("username")
        .optional({ checkFalsy: true })
        .isString()
        .withMessage("Username must be a string")
        .bail()
        .trim()
        .isLength({ min: 3, max: 30 })
        .withMessage(
            "Username must be between 3 and 30 characters"
        )
        .bail()
        .matches(/^[A-Za-z0-9._-]+$/)
        .withMessage(
            "Username may contain letters, numbers, dots, underscores, and hyphens"
        ),

    body("password")
        .isString()
        .withMessage("Password must be a string")
        .bail()
        .isLength({ min: 8, max: 128 })
        .withMessage(
            "Password must be between 8 and 128 characters"
        )
        .bail()
        .matches(/[a-z]/)
        .withMessage(
            "Password must contain a lowercase letter"
        )
        .bail()
        .matches(/[A-Z]/)
        .withMessage(
            "Password must contain an uppercase letter"
        )
        .bail()
        .matches(/[0-9]/)
        .withMessage(
            "Password must contain a number"
        )
        .bail()
        .matches(/[^A-Za-z0-9]/)
        .withMessage(
            "Password must contain a special character"
        )
];

// LOGIN VALIDATION
exports.validateAdminLogin = [
    body("identifier")
        .isString()
        .withMessage("Identifier must be a string")
        .bail()
        .trim()
        .notEmpty()
        .withMessage(
            "Email, mobile number, or Admin ID is required"
        )
        .bail()
        .isLength({ max: 254 })
        .withMessage("Identifier is too long")
        .bail()
        .custom(isValidIdentifier)
        .withMessage(
            "Enter a valid email, mobile number, or Admin ID"
        ),

    body("password")
        .isString()
        .withMessage("Password must be a string")
        .bail()
        .notEmpty()
        .withMessage("Password is required")
        .bail()
        .custom((value) => value.trim().length > 0)
        .withMessage(
            "Password cannot contain only spaces"
        )
        .bail()
        .isLength({ max: 128 })
        .withMessage("Password is too long")
];

// FORGOT PASSWORD VALIDATION
exports.validateForgotPassword = [
    body("identifier")
        .isString()
        .withMessage("Identifier must be a string")
        .bail()
        .trim()
        .notEmpty()
        .withMessage(
            "Email, mobile number, or Admin ID is required"
        )
        .bail()
        .isLength({ max: 254 })
        .withMessage("Identifier is too long")
        .bail()
        .custom(isValidIdentifier)
        .withMessage(
            "Enter a valid email, mobile number, or Admin ID"
        )
];

// RESET PASSWORD VALIDATION
exports.validateResetPassword = [
    body("token")
        .isString()
        .withMessage("Reset token must be a string")
        .bail()
        .trim()
        .notEmpty()
        .withMessage("Reset token is required"),

    body("newPassword")
        .isString()
        .withMessage("New password must be a string")
        .bail()
        .isLength({ min: 8, max: 128 })
        .withMessage(
            "Password must be between 8 and 128 characters"
        )
        .bail()
        .matches(/[a-z]/)
        .withMessage(
            "Password must contain a lowercase letter"
        )
        .bail()
        .matches(/[A-Z]/)
        .withMessage(
            "Password must contain an uppercase letter"
        )
        .bail()
        .matches(/[0-9]/)
        .withMessage(
            "Password must contain a number"
        )
        .bail()
        .matches(/[^A-Za-z0-9]/)
        .withMessage(
            "Password must contain a special character"
        )
];

// COMMON VALIDATION HANDLER
exports.validateRequest = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: errors.array().map((error) => ({
                field: error.path,
                message: error.msg
            }))
        });
    }

    next();
};