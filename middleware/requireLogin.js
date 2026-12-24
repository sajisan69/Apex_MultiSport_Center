import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const readToken = (req) => {
  const cookies = (req.headers.cookie || '').split(';').map((c) => c.trim());
  const found = cookies.find((c) => c.startsWith('token='));
  return found ? found.slice('token='.length) : null;
};

const findUser = async (req) => {
  let payload;
  try {
    payload = jwt.verify(readToken(req), process.env.JWT_SECRET);
  } catch {
    return null;
  }
  return User.findById(payload.id);
};

export const checkLogin = async (req, res, next) => {
  try {
    req.user = await findUser(req);
    next();
  } catch (err) {
    next(err);
  }
};

export const requireLogin = [
  checkLogin,
  (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Please log in first' });
    next();
  },
];

export const requireAdmin = [
  ...requireLogin,
  (req, res, next) => {
    if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Only the admin can do this' });
    next();
  },
];
