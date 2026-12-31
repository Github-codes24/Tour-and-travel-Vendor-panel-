const validateUpdateSettings = (req, res, next) => {
  const {
    emailNotifications,
    smsNotifications,
    loginAlerts,
    twoFactorEnabled,
  } = req.body;

  const allowedFields = [
    "emailNotifications",
    "smsNotifications",
    "loginAlerts",
    "twoFactorEnabled",
  ];

  const fields = Object.keys(req.body);

  if (
    fields.length === 0 ||
    fields.some((field) => !allowedFields.includes(field))
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide valid settings fields.",
    });
  }

  const settings = {
    emailNotifications,
    smsNotifications,
    loginAlerts,
    twoFactorEnabled,
  };

  for (const [key, value] of Object.entries(settings)) {
    if (value !== undefined && typeof value !== "boolean") {
      return res.status(400).json({
        success: false,
        message: `${key} must be a boolean value.`,
      });
    }
  }

  next();
};

const validateChangePassword = (req, res, next) => {
  const { currentPassword, newPassword } = req.body;

  if (
    typeof currentPassword !== "string" ||
    !currentPassword ||
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    newPassword.length > 128
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Current password and a new password of 8–128 characters are required.",
    });
  }

  if (currentPassword === newPassword) {
    return res.status(400).json({
      success: false,
      message: "New password must be different from current password.",
    });
  }

  next();
};

module.exports = {
  validateUpdateSettings,
  validateChangePassword,
};