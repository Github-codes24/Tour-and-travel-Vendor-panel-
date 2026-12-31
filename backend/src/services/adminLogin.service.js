const Admin = require("../models/Admin");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const createError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

// ADMIN REGISTRATION
exports.registerAdmin = async ({
    name,
    email,
    username,
    password,
    registrationKey
}) => {
    const configuredKey = process.env.ADMIN_REGISTRATION_KEY;

    // When ADMIN_REGISTRATION_KEY is configured, callers must present the
    // matching key. When it is not configured, registration is allowed so the
    // deployed admin panel keeps working without extra environment setup.
    if (configuredKey) {
        if (
            typeof registrationKey !== "string" ||
            registrationKey !== configuredKey
        ) {
            throw createError(
                "Invalid admin registration key",
                403
            );
        }
    }

    const normalizedEmail = email.trim().toLowerCase();

    const normalizedUsername =
        typeof username === "string" && username.trim()
            ? username.trim().toLowerCase()
            : undefined;

    const conditions = [
        { email: normalizedEmail }
    ];

    if (normalizedUsername) {
        conditions.push({
            username: normalizedUsername
        });
    }

    const existingAdmin = await Admin.findOne({
        $or: conditions
    });

    if (existingAdmin) {
        if (existingAdmin.email === normalizedEmail) {
            throw createError(
                "An admin with this email already exists",
                409
            );
        }

        throw createError(
            "This username is already taken",
            409
        );
    }

    const hashedPassword = await bcrypt.hash(
        password,
        12
    );

    try {
        const admin = await Admin.create({
            name: name.trim(),
            email: normalizedEmail,
            ...(normalizedUsername
                ? { username: normalizedUsername }
                : {}),
            password: hashedPassword,
            role: "admin",
            status: "active",
            isActive: true
        });

        return {
            admin: {
                id: String(admin._id),
                name: admin.name,
                email: admin.email,
                username: admin.username || null,
                role: admin.role,
                status: admin.status
            }
        };
    } catch (error) {
        if (error.code === 11000) {
            const field = Object.keys(
                error.keyPattern || {}
            )[0];

            throw createError(
                field === "username"
                    ? "This username is already taken"
                    : "An admin with this email already exists",
                409
            );
        }

        throw error;
    }
};

// ADMIN LOGIN
exports.loginAdmin = async ({
    identifier,
    password
}) => {
    if (
        typeof identifier !== "string" ||
        !identifier.trim() ||
        typeof password !== "string" ||
        !password
    ) {
        throw createError(
            "Identifier and password are required",
            400
        );
    }

    if (!process.env.JWT_SECRET) {
        throw createError(
            "JWT_SECRET is missing from environment variables",
            500
        );
    }

    const value = identifier.trim().toLowerCase();

    const admin = await Admin.findOne({
        $or: [
            { email: value },
            { username: value }
        ]
    }).select("+password");

    if (!admin) {
        throw createError(
            "Invalid identifier or password",
            401
        );
    }

    if (
        admin.isActive !== true ||
        admin.status !== "active" ||
        admin.role !== "admin"
    ) {
        throw createError(
            "Admin account is inactive or unauthorized",
            403
        );
    }

    const passwordMatches = await bcrypt.compare(
        password,
        admin.password
    );

    if (!passwordMatches) {
        throw createError(
            "Invalid identifier or password",
            401
        );
    }

    const expiresIn =
        process.env.JWT_EXPIRES_IN || "1h";

    const token = jwt.sign(
        { role: "admin" },
        process.env.JWT_SECRET,
        {
            subject: String(admin._id),
            expiresIn,
            algorithm: "HS256"
        }
    );

    admin.lastLoginAt = new Date();
    await admin.save();

    return {
        token,
        tokenType: "Bearer",
        expiresIn,
        admin: {
            id: String(admin._id),
            name: admin.name,
            email: admin.email,
            username: admin.username || null,
            role: admin.role
        }
    };
};

// FORGOT PASSWORD
exports.requestPasswordReset = async ({
    identifier
}) => {
    if (
        typeof identifier !== "string" ||
        !identifier.trim()
    ) {
        throw createError(
            "Email or username is required",
            400
        );
    }

    const value = identifier.trim().toLowerCase();

    const admin = await Admin.findOne({
        $or: [
            { email: value },
            { username: value }
        ]
    });

    if (!admin) {
        return {
            message:
                "If the account exists, password reset instructions will be sent."
        };
    }

    const resetToken = crypto
        .randomBytes(32)
        .toString("hex");

    const resetTokenHash = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");

    const expiry = new Date(
        Date.now() + 15 * 60 * 1000
    );

    admin.passwordResetTokenHash = resetTokenHash;
    admin.passwordResetTokenExpiresAt = expiry;

    await admin.save();

    // Development-only: return token for Postman testing.
    if (process.env.NODE_ENV !== "production") {
        return {
            message:
                "Password reset token generated for local testing.",
            resetToken,
            expiresAt: expiry
        };
    }

    return {
        message:
            "If the account exists, password reset instructions will be sent."
    };
};

// RESET PASSWORD
exports.resetAdminPassword = async ({
    token,
    newPassword
}) => {
    if (
        typeof token !== "string" ||
        !token.trim() ||
        typeof newPassword !== "string" ||
        !newPassword
    ) {
        throw createError(
            "Reset token and new password are required",
            400
        );
    }

    if (
        newPassword.length < 8 ||
        newPassword.length > 128 ||
        !/[a-z]/.test(newPassword) ||
        !/[A-Z]/.test(newPassword) ||
        !/[0-9]/.test(newPassword) ||
        !/[^A-Za-z0-9]/.test(newPassword)
    ) {
        throw createError(
            "Password must contain uppercase, lowercase, number, special character, and be 8-128 characters long",
            400
        );
    }

    const tokenHash = crypto
        .createHash("sha256")
        .update(token.trim())
        .digest("hex");

    const admin = await Admin.findOne({
        passwordResetTokenHash: tokenHash,
        passwordResetTokenExpiresAt: {
            $gt: new Date()
        }
    }).select(
        "+passwordResetTokenHash +passwordResetTokenExpiresAt +password"
    );

    if (!admin) {
        throw createError(
            "Invalid or expired password reset token",
            400
        );
    }

    admin.password = await bcrypt.hash(
        newPassword,
        12
    );

    admin.passwordResetTokenHash = undefined;
    admin.passwordResetTokenExpiresAt = undefined;

    await admin.save();

    return {
        message:
            "Password reset successful. You can now log in."
    };
};