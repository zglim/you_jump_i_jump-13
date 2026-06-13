/**
 * Home page route — refreshes the screencap then renders the page.
 */

const express = require('express');
const router = express.Router();
const jumpService = require('../lib/jump');

router.get('/', async function (req, res) {
  try {
    await jumpService.refreshScreencap();
  } catch (err) {
    console.error('[index] screencap refresh failed:', err.message);
  }

  res.render('index', { title: 'Jump One Jump' });
});

module.exports = router;
