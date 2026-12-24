import express from 'express';
import {
  getCourts,
  getCourtById,
  createCourt,
  updateCourt,
  deleteCourt,
  getAvailability,
} from '../controllers/courtController.js';

const router = express.Router();

router.route('/')
  .get(getCourts)
  .post(createCourt);

router.get('/:id/availability', getAvailability);

router.get('/:id', getCourtById);
router.post('/:id/update', updateCourt);
router.post('/:id/delete', deleteCourt);

export default router;
