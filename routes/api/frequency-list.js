import getFrequencyList from '../../database/sciencebowlreader/get-frequency-list.js';

import { Router } from 'express';

const router = Router();

router.use('/', async (req, res) => {
  if (isFinite(req.query.limit)) {
    req.query.limit = parseInt(req.query.limit);
  } else {
    req.query.limit = undefined;
  }

  const { level } = req.query;
  // Science Bowl levels: Middle School = 1-3, High School = 4-6, College = 7-10.
  switch (level) {
    case 'middle-school':
      req.query.difficulties = [1, 2, 3];
      break;
    case 'high-school':
      req.query.difficulties = [4, 5, 6];
      break;
    case 'college':
      req.query.difficulties = [7, 8, 9, 10];
      break;
    case 'all':
    default:
      req.query.difficulties = undefined;
      break;
  }

  if (!req.query.questionType) {
    req.query.questionType = 'all';
  }

  if (!['tossup', 'bonus', 'all'].includes(req.query.questionType)) {
    res.sendStatus(400);
    return;
  }

  const { difficulties, limit, questionType, subcategory } = req.query;

  const frequencyList = await getFrequencyList(subcategory, difficulties, limit, questionType);
  res.json({ frequencyList });
});

export default router;
