const path = require("path");
const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");

const registerRoutes = require("./routes");
const { errorHandler } = require("../middlewares/error-handler");
const { CORS_ORIGINS } = require("../config/env");
const { blockIfClientBlocked } = require("../features/traffic/middlewares/client-block.middleware");

const app = express();
const allowedOrigins = CORS_ORIGINS.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("CORS origin not allowed"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
};

app.use(helmet());
app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan("dev"));
app.use(blockIfClientBlocked);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many auth requests, try again later" }
});

app.use("/api/auth", authLimiter);

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "../features"));

registerRoutes(app);
app.use(errorHandler);

module.exports = app;
