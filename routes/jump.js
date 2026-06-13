var express = require('express');
var router = express.Router();
var jump = require('../jump')

/* POST jump execution */
router.post('/', async function(req, res, next) {
  try {
    const distance = parseFloat(req.body.distance);
    const customBoom = req.body.boom ? parseFloat(req.body.boom) : null;

    if (isNaN(distance) || distance <= 0) {
      return res.json({
        success: false,
        error: 'Invalid distance value',
        code: 'INVALID_DISTANCE'
      });
    }

    if (customBoom !== null && (isNaN(customBoom) || customBoom <= 0)) {
      return res.json({
        success: false,
        error: 'Invalid BOOM coefficient',
        code: 'INVALID_BOOM'
      });
    }

    const result = await jump.iJump(distance, customBoom);

    res.json({
      success: result.success,
      data: {
        distance: result.distance,
        boom: result.boom,
        pressDuration: result.pressDuration,
        timestamp: result.timestamp,
        details: result.jumpDetails
      },
      error: result.success ? null : result.error,
      code: result.success ? 'JUMP_SUCCESS' : 'JUMP_FAILED'
    });

  } catch (e) {
    res.json({
      success: false,
      error: e.message,
      code: 'JUMP_ERROR'
    });
  }
});

/* POST refresh screenshot */
router.post('/f5', async function(req, res, next) {
    try {
        await jump.refreshScreencap();
        res.json({
          success: true,
          message: 'Screenshot refreshed successfully',
          code: 'REFRESH_SUCCESS',
          timestamp: new Date().toISOString()
        });
    } catch (e) {
        res.json({
          success: false,
          error: e.message,
          code: 'REFRESH_FAILED'
        });
    }
});

/* GET current config */
router.get('/config', function(req, res, next) {
  try {
    const config = jump.getConfig();
    res.json({
      success: true,
      data: config,
      code: 'CONFIG_GET_SUCCESS'
    });
  } catch (e) {
    res.json({
      success: false,
      error: e.message,
      code: 'CONFIG_GET_FAILED'
    });
  }
});

/* POST update config */
router.post('/config', function(req, res, next) {
  try {
    const newBoom = parseFloat(req.body.boom);

    if (isNaN(newBoom) || newBoom <= 0) {
      return res.json({
        success: false,
        error: 'Invalid BOOM value. Must be a positive number.',
        code: 'INVALID_BOOM'
      });
    }

    const result = jump.setConfig(newBoom);

    res.json({
      success: true,
      data: result,
      message: 'Configuration updated successfully',
      code: 'CONFIG_UPDATE_SUCCESS'
    });

  } catch (e) {
    res.json({
      success: false,
      error: e.message,
      code: 'CONFIG_UPDATE_FAILED'
    });
  }
});

module.exports = router;
