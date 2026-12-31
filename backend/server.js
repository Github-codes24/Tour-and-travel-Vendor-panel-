require("dotenv").config();

const crypto = require("crypto");
const mongoose = require("mongoose");

const app = require("./src/app");
const connectDB = require("./src/config/db");

const PORT = process.env.PORT || 5000;

// Ensure a JWT secret is always available, even when the hosting platform has
// not provided JWT_SECRET in the environment. The secret is generated once and
// persisted in MongoDB, so it is never exposed in the repository and access
// tokens stay valid across server restarts.
const ensureJwtSecret = async () => {
  if (process.env.JWT_SECRET) {
    return;
  }

  const settings = mongoose.connection.collection("app_settings");
  const record = await settings.findOne({ _id: "jwt_secret" });

  if (record && record.value) {
    process.env.JWT_SECRET = record.value;
    console.log("JWT secret loaded from MongoDB.");
    return;
  }

  const secret = crypto.randomBytes(48).toString("hex");

  await settings.updateOne(
    { _id: "jwt_secret" },
    { $set: { value: secret, updatedAt: new Date() } },
    { upsert: true }
  );

  process.env.JWT_SECRET = secret;
  console.log("Generated a new JWT secret and stored it in MongoDB.");
};

const startServer = async () => {
  await connectDB();
  await ensureJwtSecret();

  app.listen(PORT, () => {
    console.log(`Tour & Travel Backend running on port ${PORT}`);
  });
};

startServer().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exitCode = 1;
});
