import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      const err = new Error('Authorization required');
      err.statusCode = 401;
      throw err;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'geoattend-dev-secret');
    const user = await User.findOne({ userId: decoded.userId });

    if (!user) {
      const err = new Error('User not found');
      err.statusCode = 401;
      throw err;
    }

    req.user = { userId: user.userId, name: user.name, _id: user._id };
    next();
  } catch (_err) {
    const err = new Error('Invalid or expired token');
    err.statusCode = 401;
    next(err);
  }
};
