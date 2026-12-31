const mongoose = require("mongoose");

const Vendor = require("../models/Vendor");
const User = require("../models/User");
const VendorTour = require("../models/VendorTour");
const TravelPackage = require("../models/TravelPackage");
const VendorBooking = require("../models/VendorBooking");
const UserBooking = require("../models/UserBooking");
const PaymentAttempt = require("../models/PaymentAttempt");
const UserPayment = require("../models/UserPayment");
const VendorPayout = require("../models/VendorPayout");
const Expense = require("../models/Expense");

// Date filter helper
const getDateFilter = (filters = {}, field = "createdAt") => {
    const dateFilter = {};

    if (filters.from) {
        const from = new Date(filters.from);

        if (Number.isNaN(from.getTime())) {
            throw new Error("Invalid from date.");
        }

        dateFilter.$gte = from;
    }

    if (filters.to) {
        const to = new Date(filters.to);

        if (Number.isNaN(to.getTime())) {
            throw new Error("Invalid to date.");
        }

        to.setHours(23, 59, 59, 999);
        dateFilter.$lte = to;
    }

    return Object.keys(dateFilter).length
        ? { [field]: dateFilter }
        : {};
};

// ADMIN ANALYTICS OVERVIEW
exports.getOverview = async (filters = {}) => {
    const dateFilter = getDateFilter(filters);

    const [
        totalVendors,
        activeVendors,
        inactiveVendors,
        pendingVendors,
        totalCustomers,
        totalPackages,
        totalVendorTours,
        websiteBookings,
        vendorBookings,
        payouts,
        websiteRevenue,
        vendorRevenue
    ] = await Promise.all([
        Vendor.countDocuments(dateFilter),
        Vendor.countDocuments({ ...dateFilter, status: "active" }),
        Vendor.countDocuments({ ...dateFilter, status: "inactive" }),
        Vendor.countDocuments({ ...dateFilter, status: "pending" }),

        User.countDocuments({ ...dateFilter, role: "user" }),

        TravelPackage.countDocuments(dateFilter),
        VendorTour.countDocuments(dateFilter),

        UserBooking.countDocuments(dateFilter),
        VendorBooking.countDocuments(dateFilter),

        VendorPayout.aggregate([
            { $match: dateFilter },
            {
                $group: {
                    _id: "$status",
                    totalAmount: { $sum: "$amount" },
                    count: { $sum: 1 }
                }
            }
        ]),

        UserPayment.aggregate([
            {
                $match: {
                    ...getDateFilter(filters),
                    status: "captured"
                }
            },
            {
                $group: {
                    _id: "$currency",
                    total: { $sum: "$amountPaise" }
                }
            }
        ]),

        PaymentAttempt.aggregate([
            {
                $match: {
                    ...getDateFilter(filters, "paidAt"),
                    status: "captured"
                }
            },
            {
                $group: {
                    _id: "$currency",
                    total: { $sum: "$amount" }
                }
            }
        ])
    ]);

    const payoutSummary = {};

    payouts.forEach(item => {
        payoutSummary[item._id] = {
            count: item.count,
            amount: item.totalAmount
        };
    });

    const revenue = {};

    websiteRevenue.forEach(item => {
        revenue[item._id] =
            (revenue[item._id] || 0) + item.total / 100;
    });

    vendorRevenue.forEach(item => {
        revenue[item._id] =
            (revenue[item._id] || 0) + item.total / 100;
    });

    return {
        vendors: {
            total: totalVendors,
            active: activeVendors,
            inactive: inactiveVendors,
            pending: pendingVendors
        },
        customers: {
            total: totalCustomers
        },
        packages: {
            websitePackages: totalPackages,
            vendorTours: totalVendorTours
        },
        bookings: {
            websiteBookings,
            vendorBookings,
            total: websiteBookings + vendorBookings
        },
        revenueByCurrency: Object.entries(revenue).map(([currency, amount]) => ({
            currency,
            amount: Number(amount.toFixed(2))
        })),
        payouts: payoutSummary
    };
};

// ADMIN SALES REPORT
exports.getSalesReport = async (filters = {}) => {
    const dateFilter = getDateFilter(filters);

    const [websiteSales, vendorSales] = await Promise.all([
        UserBooking.aggregate([
            {
                $match: {
                    ...dateFilter,
                    status: { $in: ["confirmed", "completed"] }
                }
            },
            {
                $group: {
                    _id: "$packageSnapshot.currency",
                    totalSales: { $sum: "$totalAmount" },
                    bookings: { $sum: 1 },
                    travelers: { $sum: "$totalTravelers" }
                }
            }
        ]),

        VendorBooking.aggregate([
            {
                $match: {
                    ...dateFilter,
                    status: { $in: ["confirmed", "completed"] }
                }
            },
            {
                $group: {
                    _id: "$currency",
                    totalSales: { $sum: "$totalAmount" },
                    bookings: { $sum: 1 },
                    travelers: { $sum: "$travelers" }
                }
            }
        ])
    ]);

    return {
        websiteSales,
        vendorSales
    };
};

// ADMIN BOOKING ANALYTICS
exports.getBookingAnalytics = async (filters = {}) => {
    const dateFilter = getDateFilter(filters);

    const [websiteBookings, vendorBookings] = await Promise.all([
        UserBooking.aggregate([
            { $match: dateFilter },
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    totalAmount: { $sum: "$totalAmount" },
                    travelers: { $sum: "$totalTravelers" }
                }
            }
        ]),

        VendorBooking.aggregate([
            { $match: dateFilter },
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    totalAmount: { $sum: "$totalAmount" },
                    travelers: { $sum: "$travelers" }
                }
            }
        ])
    ]);

    const [websitePayments, vendorPayments] = await Promise.all([
        UserBooking.aggregate([
            { $match: dateFilter },
            {
                $group: {
                    _id: "$paymentStatus",
                    count: { $sum: 1 }
                }
            }
        ]),

        VendorBooking.aggregate([
            { $match: dateFilter },
            {
                $group: {
                    _id: "$paymentStatus",
                    count: { $sum: 1 }
                }
            }
        ])
    ]);

    return {
        websiteBookings,
        vendorBookings,
        paymentStatus: {
            website: websitePayments,
            vendor: vendorPayments
        }
    };
};

// ADMIN REVENUE REPORT
exports.getRevenueReport = async (filters = {}) => {
    const [websiteRevenue, vendorRevenue] = await Promise.all([
        UserPayment.aggregate([
            {
                $match: {
                    ...getDateFilter(filters),
                    status: "captured"
                }
            },
            {
                $group: {
                    _id: "$currency",
                    totalPaise: { $sum: "$amountPaise" },
                    transactions: { $sum: 1 }
                }
            }
        ]),

        PaymentAttempt.aggregate([
            {
                $match: {
                    ...getDateFilter(filters, "paidAt"),
                    status: "captured"
                }
            },
            {
                $group: {
                    _id: "$currency",
                    totalPaise: { $sum: "$amount" },
                    transactions: { $sum: 1 }
                }
            }
        ])
    ]);

    return {
        websiteRevenue: websiteRevenue.map(item => ({
            currency: item._id,
            totalRevenue: Number((item.totalPaise / 100).toFixed(2)),
            transactions: item.transactions
        })),

        vendorRevenue: vendorRevenue.map(item => ({
            currency: item._id,
            totalRevenue: Number((item.totalPaise / 100).toFixed(2)),
            transactions: item.transactions
        }))
    };
};

// ADMIN VENDOR REPORT
exports.getVendorReport = async (filters = {}) => {
    const dateFilter = getDateFilter(filters);

    const vendors = await Vendor.find(dateFilter)
        .select("name email mobileNumber status createdAt")
        .lean();

    const [packageStats, tourStats, websiteBookingStats, vendorBookingStats] =
        await Promise.all([
            TravelPackage.aggregate([
                { $match: { ...getDateFilter(filters), vendorId: { $exists: true } } },
                {
                    $group: {
                        _id: "$vendorId",
                        packages: { $sum: 1 }
                    }
                }
            ]),

            VendorTour.aggregate([
                { $match: getDateFilter(filters) },
                {
                    $group: {
                        _id: "$vendor",
                        tours: { $sum: 1 }
                    }
                }
            ]),

            UserBooking.aggregate([
                { $match: getDateFilter(filters) },
                {
                    $group: {
                        _id: "$vendorId",
                        bookings: { $sum: 1 },
                        sales: { $sum: "$totalAmount" }
                    }
                }
            ]),

            VendorBooking.aggregate([
                { $match: getDateFilter(filters) },
                {
                    $group: {
                        _id: "$vendor",
                        bookings: { $sum: 1 },
                        sales: { $sum: "$totalAmount" }
                    }
                }
            ])
        ]);

    const makeMap = (items) =>
        new Map(items.map(item => [String(item._id), item]));

    const packageMap = makeMap(packageStats);
    const tourMap = makeMap(tourStats);
    const websiteMap = makeMap(websiteBookingStats);
    const bookingMap = makeMap(vendorBookingStats);

    return vendors.map(vendor => {
        const id = String(vendor._id);

        const website = websiteMap.get(id);
        const vendorBooking = bookingMap.get(id);

        return {
            vendor,
            packages: packageMap.get(id)?.packages || 0,
            tours: tourMap.get(id)?.tours || 0,
            websiteBookings: website?.bookings || 0,
            vendorBookings: vendorBooking?.bookings || 0,
            websiteSales: website?.sales || 0,
            vendorSales: vendorBooking?.sales || 0
        };
    });
};

// ADMIN CUSTOMER INSIGHTS
exports.getCustomerInsights = async (filters = {}) => {
    const dateFilter = getDateFilter(filters);

    const [
        totalCustomers,
        activeCustomers,
        websiteCustomers,
        vendorCustomers
    ] = await Promise.all([
        User.countDocuments({ role: "user" }),

        User.countDocuments({
            role: "user",
            isActive: true
        }),

        UserBooking.aggregate([
            { $match: dateFilter },
            {
                $group: {
                    _id: "$userId",
                    bookings: { $sum: 1 },
                    spending: { $sum: "$totalAmount" }
                }
            }
        ]),

        VendorBooking.aggregate([
            {
                $match: {
                    ...dateFilter,
                    customer: { $ne: null }
                }
            },
            {
                $group: {
                    _id: "$customer",
                    bookings: { $sum: 1 },
                    spending: { $sum: "$totalAmount" }
                }
            }
        ])
    ]);

    return {
        totalCustomers,
        activeCustomers,
        websiteCustomers: {
            uniqueCustomers: websiteCustomers.length,
            details: websiteCustomers
        },
        vendorCustomers: {
            uniqueCustomers: vendorCustomers.length,
            details: vendorCustomers
        }
    };
};

// ADMIN EXPENSE REPORT
exports.getExpenseReport = async (filters = {}) => {
    const dateFilter = getDateFilter(filters);

    const [categorySummary, vendorSummary, expenseTrends] = await Promise.all([
        Expense.aggregate([
            { $match: dateFilter },
            {
                $group: {
                    _id: {
                        category: "$category",
                        currency: "$currency"
                    },
                    totalAmount: { $sum: "$amount" },
                    count: { $sum: 1 }
                }
            }
        ]),

        Expense.aggregate([
            { $match: dateFilter },
            {
                $group: {
                    _id: "$vendor",
                    totalAmount: { $sum: "$amount" },
                    count: { $sum: 1 }
                }
            },
            {
                $lookup: {
                    from: "vendors",
                    localField: "_id",
                    foreignField: "_id",
                    as: "vendor"
                }
            },
            {
                $unwind: {
                    path: "$vendor",
                    preserveNullAndEmptyArrays: true
                }
            },
            {
                $project: {
                    vendorId: "$_id",
                    vendorName: "$vendor.name",
                    totalAmount: 1,
                    count: 1
                }
            }
        ]),

        Expense.aggregate([
            { $match: dateFilter },
            {
                $group: {
                    _id: {
                        date: {
                            $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$expenseDate"
                            }
                        },
                        currency: "$currency"
                    },
                    totalAmount: { $sum: "$amount" }
                }
            },
            { $sort: { "_id.date": 1 } }
        ])
    ]);

    return {
        categorySummary,
        vendorSummary,
        expenseTrends
    };
};

// ADMIN PROFIT & LOSS REPORT
exports.getProfitLossReport = async (filters = {}) => {
    const [websiteRevenue, vendorRevenue, expenses, payouts] = await Promise.all([
        UserPayment.aggregate([
            {
                $match: {
                    ...getDateFilter(filters),
                    status: "captured"
                }
            },
            {
                $group: {
                    _id: "$currency",
                    total: { $sum: "$amountPaise" }
                }
            }
        ]),

        PaymentAttempt.aggregate([
            {
                $match: {
                    ...getDateFilter(filters, "paidAt"),
                    status: "captured"
                }
            },
            {
                $group: {
                    _id: "$currency",
                    total: { $sum: "$amount" }
                }
            }
        ]),

        Expense.aggregate([
            { $match: getDateFilter(filters) },
            {
                $group: {
                    _id: "$currency",
                    total: { $sum: "$amount" }
                }
            }
        ]),

        VendorPayout.aggregate([
            {
                $match: {
                    ...getDateFilter(filters, "paidAt"),
                    status: "paid"
                }
            },
            {
                $group: {
                    _id: "$currency",
                    total: { $sum: "$amount" }
                }
            }
        ])
    ]);

    const currencies = new Set([
        ...websiteRevenue.map(item => item._id),
        ...vendorRevenue.map(item => item._id),
        ...expenses.map(item => item._id),
        ...payouts.map(item => item._id)
    ]);

    const findAmount = (array, currency) =>
        array.find(item => item._id === currency)?.total || 0;

    return Array.from(currencies).map(currency => {
        const website = findAmount(websiteRevenue, currency) / 100;
        const vendor = findAmount(vendorRevenue, currency) / 100;
        const expense = findAmount(expenses, currency);
        const payout = findAmount(payouts, currency);

        const totalCollectedRevenue = website + vendor;

        return {
            currency,
            websiteRevenue: Number(website.toFixed(2)),
            vendorRevenue: Number(vendor.toFixed(2)),
            totalCollectedRevenue: Number(totalCollectedRevenue.toFixed(2)),
            vendorReportedExpenses: Number(expense.toFixed(2)),
            vendorPayoutsPaid: Number(payout.toFixed(2)),
            revenueMinusVendorExpenses: Number(
                (totalCollectedRevenue - expense).toFixed(2)
            )
        };
    });
};