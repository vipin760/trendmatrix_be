function renderHealthPage(req, res) {
  return res.render("health/views/index", {
    title: "Trading View Status",
    message: "Trading View is running"
  });
}

module.exports = {
  renderHealthPage
};