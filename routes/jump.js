/**
 * Jump & refresh API routes.
 * Thin handlers — all logic lives in lib/jump.js.
 */

const express = require('express');
const router = express.Router();
const jumpService = require('../lib/jump');
const response = require('../lib/response');

/**
 * POST / — Execute a jump.
 * Expects { distance: <number> } in the request body.
 */
router.post('/', async function (req, res) {
  try {
    await jumpService.performJump(req.body.distance);
    response.success(res);
  } catch (err) {
    response.fail(res, err);
  }
});

/**
 * POST /f5 — Refresh the screencap without jumping.
 */
router.post('/f5', async function (req, res) {
  try {
    await jumpService.refreshScreencap();
    response.success(res);
  } catch (err) {
    response.fail(res, err);
  }
});

module.exports = router;
