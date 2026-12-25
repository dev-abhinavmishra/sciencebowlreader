import getAvailableLevels from '../../database/sciencebowlreader/get-available-levels.js';
import getAvailableRounds from '../../database/sciencebowlreader/get-available-rounds.js';
import getSetList from '../../database/sciencebowlreader/get-set-list.js';
import { getVerifiedUsername } from '../../server/authentication.js';

import { Router } from 'express';

const router = Router();

router.get('/', async (req, res) => {
  // Signed-in users also see their own private uploads in the list.
  const [{ setList, setMeta }, rounds, levels] = await Promise.all([
    getSetList(getVerifiedUsername(req.session)),
    getAvailableRounds(),
    getAvailableLevels()
  ]);
  res.header('Access-Control-Allow-Origin', '*');
  res.json({ setList, setMeta, rounds, levels });
});

export default router;
