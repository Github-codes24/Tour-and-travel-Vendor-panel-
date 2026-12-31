const mongoose = require("mongoose");

const VendorTour = require("../models/VendorTour");
const VendorBooking = require("../models/VendorBooking");
const VendorPayout = require("../models/VendorPayout");
const VendorReview = require("../models/VendorReview");
const PaymentAttempt = require("../models/PaymentAttempt");
const Expense = require("../models/Expense");
const getOverview = async (vendorId) => {
    const vendor = new mongoose.Types.ObjectId(vendorId);

    const [
        totalTours,
        bookingStats,
        payoutStats,
        reviewStats
    ] = await Promise.all([

        // Total Tours
        VendorTour.countDocuments({ vendor }),

        // Booking Analytics
        VendorBooking.aggregate([
            { $match: { vendor } },
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    sales: {
                        $sum: {
                            $cond: [
                                { $in: ["$status", ["confirmed", "completed"]] },
                                "$totalAmount",
                                0
                            ]
                        }
                    }
                }
            }
        ]),

        // Payout Analytics
        VendorPayout.aggregate([
            { $match: { vendor } },
            {
                $group: {
                    _id: "$status",
                    amount: { $sum: "$amount" },
                    count: { $sum: 1 }
                }
            }
        ]),

        // Customer Review Analytics
        VendorReview.aggregate([
            { $match: { vendor } },
            {
                $group: {
                    _id: null,
                    totalReviews: { $sum: 1 },
                    averageRating: { $avg: "$rating" }
                }
            }
        ])
    ]);

    const bookings = {
        total: 0,
        inquiry: 0,
        confirmed: 0,
        cancelled: 0,
        completed: 0,
        totalSales: 0
    };

    bookingStats.forEach((item) => {
        bookings.total += item.count;
        bookings[item._id] = item.count;
        bookings.totalSales += item.sales;
    });

    const payouts = {};

    payoutStats.forEach((item) => {
        payouts[item._id] = {
            count: item.count,
            amount: item.amount
        };
    });

    return {
        tours: {
            total: totalTours
        },

        bookings,

        payouts,

        reviews: {
            total: reviewStats[0]?.totalReviews || 0,
            averageRating: Number(
                (reviewStats[0]?.averageRating || 0).toFixed(2)
            )
        }
    };
};

const getSalesReport = async (vendorId, filters = {}) => {
    const vendor = new mongoose.Types.ObjectId(vendorId);

    const match = {
        vendor,
        status: { $in: ["confirmed", "completed"] }
    };

    if (filters.from || filters.to) {
        match.createdAt = {};

        if (filters.from) {
            const fromDate = new Date(filters.from);

            if (isNaN(fromDate.getTime())) {
                throw new Error("Invalid from date.");
            }

            match.createdAt.$gte = fromDate;
        }

        if (filters.to) {
            const toDate = new Date(filters.to);

            if (isNaN(toDate.getTime())) {
                throw new Error("Invalid to date.");
            }

            toDate.setHours(23, 59, 59, 999);
            match.createdAt.$lte = toDate;
        }
    }

    const result = await VendorBooking.aggregate([
        { $match: match },
        {
            $group: {
                _id: {
                    date: {
                        $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$createdAt"
                        }
                    },
                    currency: "$currency"
                },
                totalBookings: { $sum: 1 },
                totalSales: { $sum: "$totalAmount" }
            }
        },
        {
            $sort: { "_id.date": 1 }
        }
    ]);

    return result;
};

const getBookingAnalytics = async (vendorId, filters = {}) => {
    const vendor = new mongoose.Types.ObjectId(vendorId);

    const match = { vendor };

    if (filters.from || filters.to) {
        match.createdAt = {};

        if (filters.from) {
            const fromDate = new Date(filters.from);

            if (isNaN(fromDate.getTime())) {
                throw new Error("Invalid from date.");
            }

            match.createdAt.$gte = fromDate;
        }

        if (filters.to) {
            const toDate = new Date(filters.to);

            if (isNaN(toDate.getTime())) {
                throw new Error("Invalid to date.");
            }

            toDate.setHours(23, 59, 59, 999);
            match.createdAt.$lte = toDate;
        }
    }

    const [
        statusStats,
        paymentStats,
        travelerStats,
        bookingTrends,
        bookingValues
    ] = await Promise.all([

        VendorBooking.aggregate([
            { $match: match },
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 }
                }
            }
        ]),

        VendorBooking.aggregate([
            { $match: match },
            {
                $group: {
                    _id: "$paymentStatus",
                    count: { $sum: 1 }
                }
            }
        ]),

        VendorBooking.aggregate([
            { $match: match },
            {
                $group: {
                    _id: null,
                    totalTravelers: { $sum: "$travelers" },
                    averageTravelers: { $avg: "$travelers" }
                }
            }
        ]),

        VendorBooking.aggregate([
            { $match: match },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$createdAt"
                        }
                    },
                    totalBookings: { $sum: 1 },
                    totalTravelers: { $sum: "$travelers" }
                }
            },
            { $sort: { _id: 1 } }
        ]),

        VendorBooking.aggregate([
            { $match: match },
            {
                $group: {
                    _id: "$currency",
                    totalBookingValue: { $sum: "$totalAmount" }
                }
            }
        ])
    ]);

    const statuses = {
        inquiry: 0,
        confirmed: 0,
        cancelled: 0,
        completed: 0
    };

    statusStats.forEach((item) => {
        statuses[item._id] = item.count;
    });

    const payments = {
        unpaid: 0,
        paid: 0,
        refunded: 0
    };

    paymentStats.forEach((item) => {
        payments[item._id] = item.count;
    });

    return {
        totalBookings: statusStats.reduce(
            (total, item) => total + item.count, 0
        ),

        bookingStatus: statuses,

        paymentStatus: payments,

        travelers: {
            total: travelerStats[0]?.totalTravelers || 0,
            average: Number(
                (travelerStats[0]?.averageTravelers || 0).toFixed(2)
            )
        },

        bookingValue: bookingValues,

        bookingTrends
    };
};

const getRevenueReport = async (vendorId, filters = {}) => {
    const vendor = new mongoose.Types.ObjectId(vendorId);

    const match = {
        vendor,
        status: "captured",
        paidAt: { $ne: null }
    };

    if (filters.from || filters.to) {
        if (filters.from) {
            const fromDate = new Date(filters.from);

            if (isNaN(fromDate.getTime())) {
                throw new Error("Invalid from date.");
            }

            match.paidAt.$gte = fromDate;
        }

        if (filters.to) {
            const toDate = new Date(filters.to);

            if (isNaN(toDate.getTime())) {
                throw new Error("Invalid to date.");
            }

            toDate.setHours(23, 59, 59, 999);
            match.paidAt.$lte = toDate;
        }
    }

    const [revenueSummary, revenueTrends] = await Promise.all([

        PaymentAttempt.aggregate([
            { $match: match },
            {
                $group: {
                    _id: "$currency",
                    totalPayments: { $sum: 1 },
                    totalRevenue: {
                        $sum: { $divide: ["$amount", 100] }
                    }
                }
            }
        ]),

        PaymentAttempt.aggregate([
            { $match: match },
            {
                $group: {
                    _id: {
                        date: {
                            $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$paidAt"
                            }
                        },
                        currency: "$currency"
                    },
                    totalPayments: { $sum: 1 },
                    totalRevenue: {
                        $sum: { $divide: ["$amount", 100] }
                    }
                }
            },
            { $sort: { "_id.date": 1 } }
        ])
    ]);

    return {
        revenueSummary,
        revenueTrends
    };
};

const getPackagePerformance = async (vendorId, filters = {}) => {
    const match = {
        vendor: new mongoose.Types.ObjectId(vendorId),
        tour: { $ne: null },
    };

    if (filters.from || filters.to) {
        match.createdAt = {};

        if (filters.from) {
            match.createdAt.$gte = new Date(filters.from);
        }

        if (filters.to) {
            const toDate = new Date(filters.to);
            toDate.setHours(23, 59, 59, 999);
            match.createdAt.$lte = toDate;
        }
    }

    const bookingStats = await VendorBooking.aggregate([
        { $match: match },
        {
            $group: {
                _id: {
                    tour: "$tour",
                    currency: "$currency",
                },
                totalBookings: { $sum: 1 },
                confirmedBookings: {
                    $sum: {
                        $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0],
                    },
                },
                completedBookings: {
                    $sum: {
                        $cond: [{ $eq: ["$status", "completed"] }, 1, 0],
                    },
                },
                totalTravelers: {
                    $sum: {
                        $cond: [
                            { $ne: ["$status", "cancelled"] },
                            "$travelers",
                            0,
                        ],
                    },
                },
                totalSales: {
                    $sum: {
                        $cond: [
                            { $in: ["$status", ["confirmed", "completed"]] },
                            "$totalAmount",
                            0,
                        ],
                    },
                },
            },
        },
    ]);

    const tours = await VendorTour.find({
        vendor: vendorId,
    }).select("title destination pricePerPerson durationDays status");

    const performance = tours.map((tour) => {
        const stats = bookingStats.filter(
            (item) => item._id.tour.toString() === tour._id.toString()
        );

        return {
            tourId: tour._id,
            title: tour.title,
            destination: tour.destination,
            pricePerPerson: tour.pricePerPerson,
            durationDays: tour.durationDays,
            status: tour.status,
            totalBookings: stats.reduce(
                (sum, item) => sum + item.totalBookings, 0
            ),
            confirmedBookings: stats.reduce(
                (sum, item) => sum + item.confirmedBookings, 0
            ),
            completedBookings: stats.reduce(
                (sum, item) => sum + item.completedBookings, 0
            ),
            totalTravelers: stats.reduce(
                (sum, item) => sum + item.totalTravelers, 0
            ),
            sales: stats.map((item) => ({
                currency: item._id.currency,
                amount: item.totalSales,
            })),
        };
    });

    performance.sort(
        (a, b) => b.totalBookings - a.totalBookings
    );

    return {
        totalPackages: tours.length,
        totalBookings: performance.reduce(
            (sum, item) => sum + item.totalBookings, 0
        ),
        mostPopularTours: performance.slice(0, 5),
        packagePerformance: performance,
    };
};

const getCustomerInsights = async (vendorId, filters = {}) => {
    const match = {
        vendor: new mongoose.Types.ObjectId(vendorId),
    };

    if (filters.from || filters.to) {
        match.createdAt = {};

        if (filters.from) {
            match.createdAt.$gte = new Date(filters.from);
        }

        if (filters.to) {
            const toDate = new Date(filters.to);
            toDate.setHours(23, 59, 59, 999);
            match.createdAt.$lte = toDate;
        }
    }

    const customers = await VendorBooking.aggregate([
        { $match: match },
        {
            $group: {
                _id: {
                    $cond: [
                        { $ne: ["$customer", null] },
                        { $toString: "$customer" },
                        {
                            $cond: [
                                { $ne: ["$customerEmail", ""] },
                                { $toLower: "$customerEmail" },
                                {
                                    $cond: [
                                        { $ne: ["$customerPhone", ""] },
                                        "$customerPhone",
                                        "$customerName"
                                    ]
                                }
                            ]
                        }
                    ]
                },
                customerName: { $first: "$customerName" },
                customerEmail: { $first: "$customerEmail" },
                customerPhone: { $first: "$customerPhone" },
                totalBookings: { $sum: 1 },
                totalTravelers: { $sum: "$travelers" },
                totalBookingValue: {
                    $sum: {
                        $cond: [
                            { $in: ["$status", ["confirmed", "completed"]] },
                            "$totalAmount",
                            0
                        ]
                    }
                },
                currencies: { $addToSet: "$currency" },
                lastBookingDate: { $max: "$createdAt" }
            }
        },
        { $sort: { totalBookings: -1 } }
    ]);

    const totalCustomers = customers.length;

    const newCustomers = customers.filter(
        customer => customer.totalBookings === 1
    ).length;

    const repeatCustomers = customers.filter(
        customer => customer.totalBookings > 1
    ).length;

    return {
        totalCustomers,
        newCustomers,
        repeatCustomers,
        customers
    };
};

const getExpenseReport = async (vendorId, filters = {}) => {
    const match = {
        vendor: new mongoose.Types.ObjectId(vendorId),
    };

    if (filters.from || filters.to) {
        match.expenseDate = {};

        if (filters.from) {
            match.expenseDate.$gte = new Date(filters.from);
        }

        if (filters.to) {
            const toDate = new Date(filters.to);
            toDate.setHours(23, 59, 59, 999);
            match.expenseDate.$lte = toDate;
        }
    }

    const expenseSummary = await Expense.aggregate([
        { $match: match },
        {
            $group: {
                _id: {
                    category: "$category",
                    currency: "$currency",
                },
                totalExpenses: { $sum: "$amount" },
                totalRecords: { $sum: 1 },
            },
        },
        { $sort: { "_id.category": 1 } },
    ]);

    const expenseTrends = await Expense.aggregate([
        { $match: match },
        {
            $group: {
                _id: {
                    date: {
                        $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$expenseDate",
                        },
                    },
                    currency: "$currency",
                },
                totalExpenses: { $sum: "$amount" },
                totalRecords: { $sum: 1 },
            },
        },
        { $sort: { "_id.date": 1 } },
    ]);

    return {
        totalExpenseRecords: expenseSummary.reduce(
            (sum, item) => sum + item.totalRecords,
            0
        ),
        expenseSummary,
        expenseTrends,
    };
};

const getProfitLossReport = async (vendorId, filters = {}) => {
    const vendorObjectId = new mongoose.Types.ObjectId(vendorId);

    // Revenue date filter
    const revenueMatch = {
        vendor: vendorObjectId,
        status: "captured",
        paidAt: { $ne: null },
    };

    if (filters.from || filters.to) {
        revenueMatch.paidAt = { $ne: null };

        if (filters.from) {
            revenueMatch.paidAt.$gte = new Date(filters.from);
        }

        if (filters.to) {
            const toDate = new Date(filters.to);
            toDate.setHours(23, 59, 59, 999);
            revenueMatch.paidAt.$lte = toDate;
        }
    }

    // Expense date filter
    const expenseMatch = {
        vendor: vendorObjectId,
    };

    if (filters.from || filters.to) {
        expenseMatch.expenseDate = {};

        if (filters.from) {
            expenseMatch.expenseDate.$gte = new Date(filters.from);
        }

        if (filters.to) {
            const toDate = new Date(filters.to);
            toDate.setHours(23, 59, 59, 999);
            expenseMatch.expenseDate.$lte = toDate;
        }
    }

    const [revenueData, expenseData] = await Promise.all([
        PaymentAttempt.aggregate([
            { $match: revenueMatch },
            {
                $group: {
                    _id: "$currency",
                    totalRevenue: {
                        $sum: { $divide: ["$amount", 100] },
                    },
                },
            },
        ]),

        Expense.aggregate([
            { $match: expenseMatch },
            {
                $group: {
                    _id: "$currency",
                    totalExpenses: { $sum: "$amount" },
                },
            },
        ]),
    ]);

    const currencies = new Set([
        ...revenueData.map(item => item._id),
        ...expenseData.map(item => item._id),
    ]);

    const profitLoss = Array.from(currencies).map(currency => {
        const revenue = revenueData.find(item => item._id === currency);
        const expense = expenseData.find(item => item._id === currency);

        const totalRevenue = revenue ? revenue.totalRevenue : 0;
        const totalExpenses = expense ? expense.totalExpenses : 0;
        const netProfit = totalRevenue - totalExpenses;

        return {
            currency,
            totalRevenue,
            totalExpenses,
            netProfit,
            profitMargin: totalRevenue > 0
                ? Number(((netProfit / totalRevenue) * 100).toFixed(2))
                : 0,
            status: netProfit >= 0 ? "profit" : "loss",
        };
    });

    return {
        profitLoss,
    };
};

module.exports = {
    getOverview,
    getSalesReport,
    getBookingAnalytics,
    getRevenueReport,
    getPackagePerformance,
    getCustomerInsights,
    getExpenseReport,
    getProfitLossReport,
};