import express from 'express';
import { getUsers } from '../controllers/userController.js';
import { requireAdmin } from '../middleware/requireLogin.js';

const router = express.Router();

router.get('/', requireAdmin, getUsers);

export default router;
