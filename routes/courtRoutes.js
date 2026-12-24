import express from 'express';
import {
  getCourts,
  getCourtById,
  createCourt,
  updateCourt,
  deleteCourt,
  getAvailability,
} from '../controllers/courtController.js';
import { requireAdmin } from '../middleware/requireLogin.js';

const router = express.Router();

router.route('/')
  .get(getCourts)
  .post(requireAdmin, createCourt);

router.get('/:id/availability', getAvailability);

router.get('/:id', getCourtById);
router.post('/:id/update', requireAdmin, updateCourt);
router.post('/:id/delete', requireAdmin, deleteCourt);

export default router;
