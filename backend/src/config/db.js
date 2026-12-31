const mongoose = require("mongoose");

const connectDB = async () => {
  const mongoURI = process.env.MONGODB_URI || process.env.MONGODB_URL;

  if (!mongoURI) {
    throw new Error("MONGODB_URI is missing from .env.");
  }

  if (!/^mongodb(?:\+srv)?:\/\//i.test(mongoURI)) {
    throw new Error(
      'MONGODB_URI must start with "mongodb://" or "mongodb+srv://".'
    );
  }

  await mongoose.connect(mongoURI);

  // Remove a legacy unique index only if vendors collection exists.
  const collections = await mongoose.connection.db
    .listCollections({ name: "vendors" })
    .toArray();

  if (collections.length > 0) {
    const vendorCollection = mongoose.connection.collection("vendors");
    const vendorIndexes = await vendorCollection.indexes();

    const legacyMobileIndex = vendorIndexes.find(
      (index) =>
        index.name === "mobileNumber_1" &&
        index.unique === true &&
        Object.keys(index.key || {}).length === 1 &&
        index.key.mobileNumber === 1
    );

    if (legacyMobileIndex) {
      await vendorCollection.dropIndex("mobileNumber_1");
      console.log(
        "Removed legacy unique mobileNumber index from vendors collection."
      );
    }
  }

  console.log("MongoDB connected successfully");
  return true;
};

module.exports = connectDB;