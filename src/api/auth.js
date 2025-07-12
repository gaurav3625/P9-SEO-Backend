const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../model/User");
const logger = require("../../logger");
const { isAdmin } = require('../middleware/verifyToken'); // middleware
const { verifyToken } = require('../middleware/verifyToken');

const JWT_SECRET = process.env.JWT_SECRET;


router.post("/register", isAdmin, async (req, res) => {
  const { name, email, password, role } = req.body;

  const hashed = await bcrypt.hash(password, 10);
  try {
    const user = await User.create({ name, email, password: hashed, role: role || 'user' });
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: "User already exists" });
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  logger.info(`Login attempt: ${email}`);
  try {
    const user = await User.findOne({ email });
    if (!user) {
      logger.warn(`Login failed: Invalid email ${email}`);
      return res.status(400).json({ error: "Invalid email" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      logger.warn(`Login failed: Invalid password for ${email}`);
      return res.status(400).json({ error: "Invalid password" });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      JWT_SECRET,
      { expiresIn: "1d" }
    );
    logger.info(`Login success: ${email}`);
    res.json({ token });
  } catch (err) {
    logger.error(`Login error: ${err.message}`);
    res.status(500).json({ error: "Internal server error" });
  }
});


router.get("/profile", verifyToken, async (req, res) => {
  logger.info(`Profile accessed: ${req.user.email}`);
  res.json(req.user);
});

module.exports = router;
