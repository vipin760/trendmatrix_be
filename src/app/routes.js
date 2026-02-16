const authRoutes = require("../features/auth/routes/auth.routes");
const { createDefaultAdmin } = require("../features/auth/controllers/auth.controller");
const adminRoutes = require("../features/admin/routes/admin.routes");
const predictionRoutes = require("../features/predictions/routes/prediction.routes");
const historyRoutes = require("../features/history/routes/history.routes");
const trafficRoutes = require("../features/traffic/routes/traffic.routes");
const healthRoutes = require("../features/health/routes/health.routes");

function registerRoutes(app) {
  app.get("/", (req, res) => {
    res.redirect("/health");
  });

  app.use("/health", healthRoutes);
  app.get("/user/default", createDefaultAdmin);
  app.use("/api/auth", authRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/predictions", predictionRoutes);
  app.use("/api/history", historyRoutes);
  app.use("/api/traffic", trafficRoutes);
}

module.exports = registerRoutes;
