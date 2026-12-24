import express from 'express';
import { signup, login, logout, getMe } from '../controllers/authController.js';
import { requireLogin } from '../middleware/requireLogin.js';

const router = express.Router();

router.post('/signup', signup);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', requireLogin, getMe);

export default router;
