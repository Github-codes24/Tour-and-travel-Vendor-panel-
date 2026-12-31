const validateRegister = (req, res, next) => {
  const { name, email, username, password } = req.body;

  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Name, valid email, and a password of 8–128 characters are required.",
    });
  }

  if (
    username !== undefined &&
    (typeof username !== "string" ||
      !/^[a-zA-Z0-9_.-]{3,30}$/.test(username))
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Username must be 3–30 characters and contain only letters, numbers, dots, underscores, or hyphens.",
    });
  }

  next();
};

const validateLogin = (req, res, next) => {
  const { identifier, password } = req.body;

  if (
    typeof identifier !== "string" ||
    !identifier.trim() ||
    typeof password !== "string" ||
    !password
  ) {
    return res.status(400).json({
      success: false,
      message: "Identifier and password are required.",
    });
  }

  next();
};

const validateForgotPassword = (req, res, next) => {
  const { identifier } = req.body;

  if (
    typeof identifier !== "string" ||
    !identifier.trim()
  ) {
    return res.status(400).json({
      success: false,
      message: "Email or username is required.",
    });
  }

  next();
};

const validateResetPassword = (req, res, next) => {
  const { token, newPassword } = req.body;

  if (
    typeof token !== "string" ||
    !token.trim() ||
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    newPassword.length > 128
  ) {
    return res.status(400).json({
      success: false,
      message:
        "A valid reset token and a password of 8–128 characters are required.",
    });
  }

  next();
};

module.exports = {
  validateRegister,
  validateLogin,
  validateForgotPassword,
  validateResetPassword,
};