function errorHandler(err, req, res, next) {
  if (err && err.message === "CORS origin not allowed") {
    return res.status(403).json({ message: err.message });
  }

  const status = err.status || 500;

  if (status >= 500) {
    console.error(err);
  }

  return res.status(status).json({
    message: err.message || "Internal server error"
  });
}

module.exports = {
  errorHandler
};
