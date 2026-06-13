var express = require('express');
var router = express.Router();
var screencap = require('../services/screencap');
var response = require('../services/response');

/**
 * GET /
 * 首页：尝试刷新截图后渲染页面；截图失败不阻断页面展示
 */
router.get('/', response.wrap(async function (req, res) {
  try {
    await screencap.refresh();
  } catch (e) {
    console.log('[index] screencap refresh skipped:', e.message);
  }
  res.render('index', { title: 'Jump One Jump' });
}));

module.exports = router;
