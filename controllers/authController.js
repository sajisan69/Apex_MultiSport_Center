import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const COOKIE_OPTIONS = { httpOnly: true, sameSite: 'lax' };
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role });

const startSession = (res, user) => {
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, { ...COOKIE_OPTIONS, maxAge: SEVEN_DAYS });
};

export const signup = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }
    if (Buffer.byteLength(password) > 72) {
      return res.status(400).json({ success: false, message: 'Password is too long' });
    }

    const user = new User({ name, email, password: await bcrypt.hash(password, 10) });
    await user.save();

    startSession(res, user);
    res.status(201).json({ success: true, message: 'Account created', data: publicUser(user) });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Wrong email or password' });
    }

    startSession(res, user);
    res.status(200).json({ success: true, message: 'Logged in', data: publicUser(user) });
  } catch (err) {
    next(err);
  }
};

export const logout = (req, res) => {
  res.clearCookie('token', COOKIE_OPTIONS);
  res.status(200).json({ success: true, message: 'Logged out' });
};

export const getMe = (req, res) => {
  res.status(200).json({ success: true, data: publicUser(req.user) });
};
