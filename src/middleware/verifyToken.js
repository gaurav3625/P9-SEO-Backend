const jwt = require('jsonwebtoken');
const User = require('../model/User');
const logger = require('../../logger');

const verifyToken = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    logger.warn('Auth failed: No token provided');
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      logger.warn('Auth failed: User not found for valid token');
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = user;
    logger.info(`Auth success: User ${user.email}`);
    next();
  } catch (err) {
    logger.error(`Auth failed: Invalid token - ${err.message}`);
    return res.status(401).json({ error: 'Invalid token' });
  }
};

const isAdmin = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    logger.warn('Admin check failed: No token provided');
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user || user.role !== 'admin') {
      logger.warn(`Admin check failed: User ${user?.email || 'unknown'} unauthorized`);
      return res.status(403).json({ error: 'Access denied: Admins only' });
    }

    req.user = user;
    logger.info(`Admin access granted: ${user.email}`);
    next();
  } catch (err) {
    logger.error(`Admin check failed: Invalid token - ${err.message}`);
    return res.status(401).json({ error: 'Invalid token' });
  }
};

module.exports = { verifyToken, isAdmin };
