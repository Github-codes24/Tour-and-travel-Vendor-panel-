exports.errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    console.error("API error:", err.message);

    const statusCode = err.statusCode || 500;

    return res.status(statusCode).json({
        success: false,
        message:
            statusCode === 500
                ? "Internal server error"
                : err.message
    });
};