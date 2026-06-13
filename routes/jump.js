var express = require('express');
var router = express.Router();
var jump = require('../jump');

// ---------------------------------------------------------------------------
// Concurrency lock – only one ADB operation at a time to prevent race
// conditions when the user clicks rapidly.
// ---------------------------------------------------------------------------
let busy = false;

function lock() {
  if (busy) return false;
  busy = true;
  return true;
}

function unlock() {
  busy = false;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a structured JSON response. */
function ok() {
  return { error: 0, message: 'ok' };
}

function fail(code, message) {
  return { error: 1, code: code, message: message };
}

// ---------------------------------------------------------------------------
// POST /jumponejump  – execute a jump
// ---------------------------------------------------------------------------
router.post('/', async function (req, res) {
  // Concurrency guard
  if (!lock()) {
    return res.json(fail('BUSY', '另一个操作正在执行中，请稍后再试'));
  }

  try {
    var distance = req.body.distance;

    // Validate input before touching ADB
    var validationErr = jump.validateDistance(distance);
    if (validationErr) {
      return res.json(fail(validationErr.code, validationErr.message));
    }

    await jump.iJump(distance);
    res.json(ok());
  } catch (e) {
    var code = e.code || jump.ErrorCode.UNKNOWN;
    res.json(fail(code, e.message));
  } finally {
    unlock();
  }
});

// ---------------------------------------------------------------------------
// POST /jumponejump/f5  – refresh screenshot
// ---------------------------------------------------------------------------
router.post('/f5', async function (req, res) {
  if (!lock()) {
    return res.json(fail('BUSY', '另一个操作正在执行中，请稍后再试'));
  }

  try {
    await jump.refreshScreencap();
    res.json(ok());
  } catch (e) {
    var code = e.code || jump.ErrorCode.UNKNOWN;
    res.json(fail(code, e.message));
  } finally {
    unlock();
  }
});

module.exports = router;
