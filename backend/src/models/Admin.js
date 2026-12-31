const mongoose = require("mongoose");

const adminSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        username: {
            type: String,
            unique: true,
            sparse: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            required: true,
            select: false
        },

        role: {
            type: String,
            default: "admin",
            enum: ["admin"]
        },

        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active"
        },

        isActive: {
            type: Boolean,
            default: true
        },

        lastLoginAt: {
            type: Date,
            default: null
        },

        // Password reset fields
        passwordResetTokenHash: {
            type: String,
            select: false,
            default: undefined
        },

        passwordResetTokenExpiresAt: {
            type: Date,
            select: false,
            default: undefined
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Admin", adminSchema);