require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Admin = require("../src/models/Admin");

const createTestAdmin = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing in .env");
    }

    const { TEST_ADMIN_NAME, TEST_ADMIN_EMAIL,
      TEST_ADMIN_USERNAME, TEST_ADMIN_PASSWORD } = process.env;

    if (
      !TEST_ADMIN_NAME ||
      !TEST_ADMIN_EMAIL ||
      !TEST_ADMIN_USERNAME ||
      !TEST_ADMIN_PASSWORD
    ) {
      throw new Error("Test Admin environment variables are missing");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    const email = TEST_ADMIN_EMAIL.trim().toLowerCase();
    const username = TEST_ADMIN_USERNAME.trim().toLowerCase();

    const existingAdmin = await Admin.findOne({
      $or: [{ email }, { username }]
    });

    if (existingAdmin) {
      console.log("An Admin with this email or username already exists.");
      return;
    }

    const hashedPassword = await bcrypt.hash(
      TEST_ADMIN_PASSWORD,
      12
    );

    await Admin.create({
      name: TEST_ADMIN_NAME.trim(),
      email,
      username,
      password: hashedPassword,
      role: "admin",
      status: "active",
      isActive: true
    });

    console.log("Test Admin created successfully.");
    console.log("Email:", email);
    console.log("Username:", username);
    console.log("Password is stored as a bcrypt hash.");
  } catch (error) {
    console.error("Test Admin creation failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

createTestAdmin();