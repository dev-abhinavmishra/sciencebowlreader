import getAvailableLevels from '../database/sciencebowlreader/get-available-levels.js';
import { LEGACY_PERMANENT_ROOM_RENAMES } from '../server/multiplayer/constants.js';

import { Router } from 'express';
const router = Router();

const ROOM_PAGE = 'room.html';
const ROOM_ROOT = './client/multiplayer';

function forwardQuery (req) {
  const queryIndex = req.originalUrl.indexOf('?');
  return queryIndex === -1 ? '' : req.originalUrl.slice(queryIndex);
}

// Level rooms use Science Bowl levels. Old certamen-era room links redirect
// to the renamed rooms; College falls back to the room list when the data has
// no college packets.
router.get('/:legacyRoom', async (req, res, next) => {
  const legacyName = req.params.legacyRoom;
  const normalized = legacyName.toLowerCase();
  const legacyEntry = Object.entries(LEGACY_PERMANENT_ROOM_RENAMES)
    .find(([oldName]) => oldName.toLowerCase() === normalized);
  const isCollege = normalized === 'college';

  if (!legacyEntry && !isCollege) return next();

  if (isCollege) {
    const levels = await getAvailableLevels();
    if (levels.includes(10)) return res.sendFile(ROOM_PAGE, { root: ROOM_ROOT });
    return res.redirect('/multiplayer' + forwardQuery(req));
  }

  const target = legacyEntry[1];
  if (target === 'College') {
    const levels = await getAvailableLevels();
    if (!levels.includes(10)) return res.redirect('/multiplayer' + forwardQuery(req));
  }
  return res.redirect(`/multiplayer/${encodeURIComponent(target)}${forwardQuery(req)}`);
});

router.get('/', (req, res) => {
  res.sendFile('index.html', { root: './client/multiplayer' });
});

// Team-mode landing page. The catch-all below would otherwise serve room.html
// for /multiplayer/team — match this explicitly first.
router.get('/team', (req, res) => {
  res.sendFile('team-index.html', { root: './client/multiplayer' });
});

router.get('/team/*', (req, res) => {
  res.sendFile('team-room.html', { root: './client/multiplayer' });
});

router.get('/*', (req, res) => {
  res.sendFile(ROOM_PAGE, { root: ROOM_ROOT });
});

export default router;
