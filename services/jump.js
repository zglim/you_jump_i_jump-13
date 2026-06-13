const adb = require('./adb');
const screencap = require('./screencap');
const config = require('../config');

/**
 * 跳跃核心逻辑：参数校验 → 距离换算 → 执行 ADB → 刷新截图
 */

// 当前是否正在执行跳跃
let executing = false;

/**
 * 计算两点之间的欧氏距离
 */
function calcDistance(start, end) {
  return Math.sqrt(Math.pow(start.x - end.x, 2) + Math.pow(start.y - end.y, 2));
}

/**
 * 将像素距离换算为 ADB 按压时间
 * @param {number} pixelDistance
 * @returns {number} 按压时间（ms）
 */
function toPressDuration(pixelDistance) {
  return parseInt(pixelDistance * config.pressCoefficient, 10);
}

/**
 * 校验跳跃参数
 * @param {number} distance
 * @returns {{valid: boolean, message?: string}}
 */
function validateDistance(distance) {
  if (distance === undefined || distance === null) {
    return { valid: false, message: 'distance is required' };
  }
  const d = Number(distance);
  if (isNaN(d) || d <= 0) {
    return { valid: false, message: 'distance must be a positive number' };
  }
  if (d > 3000) {
    return { valid: false, message: 'distance exceeds reasonable range' };
  }
  return { valid: true };
}

/**
 * 执行跳跃
 * @param {number} distance - 像素距离
 * @returns {Promise<{screencapUrl: string}>}
 */
async function executeJump(distance) {
  // 校验
  const check = validateDistance(distance);
  if (!check.valid) {
    throw new Error(check.message);
  }

  // 防并发
  if (executing) {
    throw new Error('a jump is already in progress');
  }
  executing = true;

  try {
    // 换算
    const duration = toPressDuration(distance);

    // 执行 ADB swipe
    await adb.swipe(duration);

    // 等待棋子落稳后刷新截图
    await new Promise(resolve => setTimeout(resolve, config.screencapDelayAfterJump));
    await screencap.refresh();

    return { screencapUrl: screencap.getImageUrl() };
  } finally {
    executing = false;
  }
}

/**
 * 当前是否正在执行
 */
function isExecuting() {
  return executing;
}

module.exports = {
  calcDistance,
  toPressDuration,
  validateDistance,
  executeJump,
  isExecuting,
};
