// routes/courtRoutes.js
// URL + HTTP method -> controller function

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
  .get(getCourts)       // GET    /api/courts
  .post(createCourt);   // POST   /api/courts

router.get('/:id/availability', getAvailability); // GET /api/courts/:id/availability?date=

router.route('/:id')
  .get(getCourtById)    // GET    /api/courts/:id
  .put(updateCourt)     // PUT    /api/courts/:id
  .delete(deleteCourt); // DELETE /api/courts/:id

export default router;
