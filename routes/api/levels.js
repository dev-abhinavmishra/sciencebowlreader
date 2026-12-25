import getAvailableLevels from '../../database/sciencebowlreader/get-available-levels.js';

import { Router } from 'express';

const router = Router();

// Levels present in the data: canonical values 5 (High School), 1 (Middle
// School), 10 (College, only when college packets exist).
router.get('/', async (_req, res) => {
  const levels = await getAvailableLevels();
  res.header('Access-Control-Allow-Origin', '*');
  res.json({ levels });
});

export default router;
