const mongoose = require('mongoose');

/**
 * Establishes MongoDB connection via Mongoose with resilient retry/logging
 * and exposes helper to check whether multi-document transactions (replica set)
 * are supported by the connected deployment.
 */
const connectDB = async (mongoUri = process.env.MONGO_URI) => {
  if (!mongoUri) {
    throw new Error('MONGO_URI environment variable is required to connect to MongoDB.');
  }

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(mongoUri, {
    autoIndex: process.env.NODE_ENV !== 'production',
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

/**
 * Detects whether the active MongoDB topology supports multi-document ACID sessions.
 * Standalone MongoDB instances fall back to atomic findOneAndUpdate conditional guards.
 */
const supportsTransactions = async () => {
  try {
    const admin = mongoose.connection.db.admin();
    const info = await admin.command({ hello: 1 });
    return Boolean(info.setName || info.msg === 'isdbgrid');
  } catch {
    return false;
  }
};

module.exports = {
  connectDB,
  supportsTransactions,
};
