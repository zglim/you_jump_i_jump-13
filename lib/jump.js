/**
 * Jump service — orchestrates the jump-and-refresh flow.
 */

const adb = require('./adb');
const config = require('../config');

/**
 * Calculate pixel distance between two points.
 */
function calcDistance(start, end) {
  return Math.sqrt(Math.pow(start.x - end.x, 2) + Math.pow(start.y - end.y, 2));
}

/**
 * Validate that a distance value is a usable positive number.
 */
function validateDistance(distance) {
  const d = Number(distance);
  if (isNaN(d) || d <= 0) {
    throw new Error('Invalid distance: must be a positive number');
  }
  return d;
}

/**
 * Convert pixel distance to swipe duration (ms).
 */
function distanceToSwipeDuration(pixelDistance) {
  return parseInt(pixelDistance * config.distanceToSwipeRatio, 10);
}

/**
 * Execute a jump: swipe → wait → take new screencap → pull to local.
 * @param {number} rawDistance - The pixel distance from the frontend.
 */
async function performJump(rawDistance) {
  const d = validateDistance(rawDistance);
  const duration = distanceToSwipeDuration(d);

  await adb.swipe(duration);

  // Wait for the game to settle before grabbing a new screenshot
  await delay(config.screencapDelayAfterJump);
  await refreshScreencap();
}

/**
 * Refresh the screencap: take on device, then pull locally.
 */
async function refreshScreencap() {
  await adb.takeScreencap();
  await adb.pullScreencap();
}

/**
 * Promise-based delay helper.
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = {
  performJump,
  refreshScreencap,
  calcDistance,
};
