const service = require("../services/adminReports.service");

const wrap = (handler) => async (req, res, next) => {
    try {
        await handler(req, res);
    } catch (error) {
        next(error);
    }
};

module.exports = {
    overview: wrap(async (req, res) => {
        const data = await service.getOverview(req.query);
        res.status(200).json({
            success: true,
            message: "Admin analytics overview fetched successfully.",
            data
        });
    }),

    sales: wrap(async (req, res) => {
        const data = await service.getSalesReport(req.query);
        res.status(200).json({
            success: true,
            message: "Admin sales report fetched successfully.",
            data
        });
    }),

    bookings: wrap(async (req, res) => {
        const data = await service.getBookingAnalytics(req.query);
        res.status(200).json({
            success: true,
            message: "Admin booking analytics fetched successfully.",
            data
        });
    }),

    revenue: wrap(async (req, res) => {
        const data = await service.getRevenueReport(req.query);
        res.status(200).json({
            success: true,
            message: "Admin revenue report fetched successfully.",
            data
        });
    }),

    vendors: wrap(async (req, res) => {
        const data = await service.getVendorReport(req.query);
        res.status(200).json({
            success: true,
            message: "Admin vendor report fetched successfully.",
            data
        });
    }),

    customers: wrap(async (req, res) => {
        const data = await service.getCustomerInsights(req.query);
        res.status(200).json({
            success: true,
            message: "Admin customer insights fetched successfully.",
            data
        });
    }),

    expenses: wrap(async (req, res) => {
        const data = await service.getExpenseReport(req.query);
        res.status(200).json({
            success: true,
            message: "Admin expense report fetched successfully.",
            data
        });
    }),

    profitLoss: wrap(async (req, res) => {
        const data = await service.getProfitLossReport(req.query);
        res.status(200).json({
            success: true,
            message: "Admin profit and loss report fetched successfully.",
            data
        });
    })
};