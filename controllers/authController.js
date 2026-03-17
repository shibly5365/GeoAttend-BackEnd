import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const createToken = (user) => {
  return jwt.sign(
    {
      sub: user._id.toString(),
      userId: user.userId,
      name: user.name
    },
    process.env.JWT_SECRET || 'geoattend-dev-secret',
    { expiresIn: '7d' }
  );
};

export const login = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const userId = String(req.body.userId || '').trim();

    if (!name || !userId) {
      const err = new Error('name and userId are required');
      err.statusCode = 400;
      throw err;
    }

    let user = await User.findOne({ userId });

    if (!user) {
      user = await User.create({ name, userId });
    } else if (user.name !== name) {
      user.name = name;
      await user.save();
    }

    const token = createToken(user);

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user._id,
        name: user.name,
        userId: user.userId
      },
      data: {
        user: {
          id: user._id,
          name: user.name,
          userId: user.userId
        },
        token
      }
    });
  } catch (err) {
    next(err);
  }
};

export const me = async (req, res) => {
  res.json({
    success: true,
    data: {
      id: req.user._id,
      name: req.user.name,
      userId: req.user.userId
    }
  });
};
