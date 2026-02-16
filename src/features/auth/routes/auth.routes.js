const express = require("express");
const {
  login,
  logout,
  me,
  refresh,
  register
} = require("../controllers/auth.controller");
const { requireAuth } = require("../middlewares/auth.middleware");
const { registerValidator, loginValidator } = require("../validators/auth.validator");
const { validateRequest } = require("../../../middlewares/validate-request");

const router = express.Router();

router.post("/register", registerValidator, validateRequest, register);
router.post("/login", loginValidator, validateRequest, login);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/me", requireAuth, me);

module.exports = router;
