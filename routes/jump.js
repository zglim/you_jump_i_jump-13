var express = require('express');
var router = express.Router();
var jumpService = require('../services/jump');
var screencap = require('../services/screencap');
var response = require('../services/response');

/**
 * POST /jumponejump
 * 执行跳跃：接收 distance，校验 → 执行 → 刷新截图 → 统一响应
 */
router.post('/', response.wrap(async function (req, res) {
  var distance = req.body.distance;
  var result = await jumpService.executeJump(distance);
  response.success(res, result);
}));

/**
 * POST /jumponejump/f5
 * 仅刷新截图
 */
router.post('/f5', response.wrap(async function (req, res) {
  await screencap.refresh();
  response.success(res, { screencapUrl: screencap.getImageUrl() });
}));

module.exports = router;
