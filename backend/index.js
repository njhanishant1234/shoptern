const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const { getMongoUri } = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const analyticRoutes = require("./routes/analyticRoutes");

const app = express();

const PORT = process.env.PORT || 5000;

let dbPromise = null;

async function ensureDbConnected() {
  if (mongoose.connection.readyState === 1) return;
  const mongoUri = getMongoUri();
  if (!mongoUri) {
    throw new Error("MONGO_URI (or MONGODB_URI) environment variable is not configured");
  }
  if (!dbPromise) {
    dbPromise = mongoose.connect(mongoUri).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  await dbPromise;
}

const configuredOrigins = (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, "");
  if (configuredOrigins.includes(normalized)) return true;

  try {
    const { hostname, protocol } = new URL(normalized);
    if (protocol !== "http:" && protocol !== "https:") return false;
    if (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)
    ) {
      return true;
    }
    if (protocol === "https:" && hostname.endsWith(".vercel.app")) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);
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
