const mongoose = require("mongoose");

const expenseSchema = new mongoose.Schema(
    {
        vendor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Vendor",
            required: true,
            index: true,
        },

        category: {
            type: String,
            required: true,
            trim: true,
            enum: [
                "transport",
                "accommodation",
                "food",
                "marketing",
                "staff",
                "maintenance",
                "other",
            ],
        },

        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: 500,
        },

        amount: {
            type: Number,
            required: true,
            min: 0.01,
        },

        currency: {
            type: String,
            uppercase: true,
            trim: true,
            default: "INR",
            maxlength: 3,
        },

        expenseDate: {
            type: Date,
            required: true,
            default: Date.now,
        },

        notes: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: "",
        },
    },
    {
        timestamps: true,
    }
);

expenseSchema.index({ vendor: 1, expenseDate: -1 });

module.exports = mongoose.model("Expense", expenseSchema);