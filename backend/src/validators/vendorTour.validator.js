const allowedStatuses = ["draft", "published", "archived"];

const validateTour = (partial = false) => (req, res, next) => {
  const body = req.body || {};
  const required = [
    "title",
    "description",
    "destination",
    "durationDays",
    "pricePerPerson",
    "capacity",
  ];
  const textFields = ["title", "description", "destination"];
  const numericFields = ["durationDays", "pricePerPerson", "capacity"];
  const fields = [...textFields, ...numericFields, "inclusions", "status"];

  if (!partial && required.some((field) => body[field] === undefined)) {
    return res.status(400).json({
      success: false,
      message: "Title, description, destination, durationDays, pricePerPerson and capacity are required.",
    });
  }

  if (Object.keys(body).some((field) => !fields.includes(field))) {
    return res.status(400).json({ success: false, message: "Request contains unsupported fields." });
  }

  for (const field of textFields) {
    if (body[field] !== undefined && (typeof body[field] !== "string" || !body[field].trim())) {
      return res.status(400).json({ success: false, message: `${field} must be a non-empty string.` });
    }
  }

  for (const field of numericFields) {
    if (body[field] !== undefined && (!Number.isFinite(body[field]) || body[field] < 0)) {
      return res.status(400).json({ success: false, message: `${field} must be a non-negative number.` });
    }
  }

  if (body.durationDays !== undefined && (!Number.isInteger(body.durationDays) || body.durationDays < 1 || body.durationDays > 365)) {
    return res.status(400).json({ success: false, message: "durationDays must be an integer from 1 to 365." });
  }
  if (body.capacity !== undefined && (!Number.isInteger(body.capacity) || body.capacity < 1)) {
    return res.status(400).json({ success: false, message: "capacity must be a positive integer." });
  }
  if (body.inclusions !== undefined && (!Array.isArray(body.inclusions) || body.inclusions.some((item) => typeof item !== "string"))) {
    return res.status(400).json({ success: false, message: "inclusions must be an array of strings." });
  }
  if (body.status !== undefined && !allowedStatuses.includes(body.status)) {
    return res.status(400).json({ success: false, message: `status must be one of: ${allowedStatuses.join(", ")}.` });
  }

  next();
};

module.exports = { validateCreateTour: validateTour(false), validateUpdateTour: validateTour(true) };
