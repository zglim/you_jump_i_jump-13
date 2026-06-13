var express = require('express');
var router = express.Router();
var jump = require('../jump');

/* POST /jumponejump/ — execute a jump */
router.post('/', async function (req, res, next) {
    try {
        var result = await jump.iJump(req.body.distance);
        res.json(result);
    } catch (e) {
        // Structured errors from jump module have { error, message, detail }
        if (e && e.error) {
            res.json(e);
        } else {
            res.json(jump.makeResult(jump.ErrorCode.INTERNAL, '服务端内部错误', String(e)));
        }
    }
});

/* POST /jumponejump/f5 — refresh screencap only */
router.post('/f5', async function (req, res, next) {
    try {
        var result = await jump.refreshScreencap();
        res.json(result);
    } catch (e) {
        if (e && e.error) {
            res.json(e);
        } else {
            res.json(jump.makeResult(jump.ErrorCode.INTERNAL, '服务端内部错误', String(e)));
        }
    }
});

module.exports = router;
