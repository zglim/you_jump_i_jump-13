const adb = require('./adb');
const config = require('../config');

/**
 * 截图管理：抓取 + 拉取 + 状态缓存
 */

// 最近一次截图的元信息
let lastScreencap = {
  timestamp: null,
};

/**
 * 完整刷新截图：设备上截图 → 拉取到本地
 */
async function refresh() {
  await adb.captureScreen();
  await adb.pullScreencap();
  lastScreencap.timestamp = Date.now();
  console.log('[screencap] refreshed at', lastScreencap.timestamp);
}

/**
 * 获取最近一次截图信息
 */
function getLastInfo() {
  return { ...lastScreencap };
}

/**
 * 获取截图在前端展示的 URL（带缓存破坏参数）
 */
function getImageUrl() {
  const v = lastScreencap.timestamp || Date.now();
  return `/images/jump_screencap/${config.screencapFilename}?v=${v}`;
}

module.exports = {
  refresh,
  getLastInfo,
  getImageUrl,
};
