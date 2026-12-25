import tossupsRouter from './tossups.js';

import { Router } from 'express';
const router = Router();

// /singleplayer goes straight to the tossups reader now that boni are read
// inline with tossups — no separate picker or bonuses-only screen.
router.get('/', (req, res) => {
  res.redirect('/singleplayer/tossups');
});

router.get('/bonuses', (req, res) => {
  res.redirect('/singleplayer/tossups');
});

// Old Question Bank address. The bank lives at /db; keep this path working for
// old links, bookmarks and cached pages, with any search query intact.
router.get('/bank', (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect('/db' + query);
});

router.use('/tossups', tossupsRouter);

export default router;
