const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const analyticRoutes = require("./routes/analyticRoutes");

const app = express();

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;

let dbPromise = null;

async function ensureDbConnected() {
  if (mongoose.connection.readyState === 1) return;
  if (!MONGO_URI) {
    throw new Error("MONGO_URI environment variable is not configured");
  }
  if (!dbPromise) {
    dbPromise = mongoose.connect(MONGO_URI).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  await dbPromise;
}

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get(["/", "/api", "/api/health"], (req, res) => {
  res.json({
    message: "Shopturn backend is running",
  });
});

// Ensure MongoDB is connected before handling API routes (serverless-safe)
app.use("/api", async (req, res, next) => {
  try {
    await ensureDbConnected();
    next();
  } catch (error) {
    console.error("MongoDB connection error:", error.message);
    res.status(500).json({ message: "Database connection failed" });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/order", orderRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/analytics", analyticRoutes);

if (require.main === module) {
  ensureDbConnected()
    .then(() => {
      console.log("MongoDB connected successfully");
      app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
      });
    })
    .catch((error) => {
      console.error("MongoDB connection error:", error.message);
    });
}

module.exports = app;
