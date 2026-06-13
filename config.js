/**
 * Centralized configuration for the Jump One Jump application.
 * All tunable parameters live here — no more magic numbers scattered across files.
 */

const path = require('path');

const config = {
  // ADB executable path (override via env if needed)
  adbPath: process.env.ADB_PATH || 'adb',

  // Remote path on the device where screenshot is saved
  screencapRemotePath: '/sdcard/screencap.png',

  // Local directory to store pulled screenshots (served as static assets)
  screencapDir: path.resolve(__dirname, 'public', 'images', 'jump_screencap'),

  // Screenshot filename
  screencapFilename: 'screencap.png',

  // Coefficient: pixel distance → swipe duration (ms)
  distanceToSwipeRatio: 4.88,

  // Swipe start position base + random jitter range
  swipeStartX: 150,
  swipeStartY: 200,
  swipeEndX: 140,
  swipeEndY: 100,
  swipeJitter: 20,

  // Wait time (ms) after a jump before pulling a new screenshot
  screencapDelayAfterJump: 2000,

  // Wait time (ms) after a manual refresh before updating the UI image
  screencapDelayAfterRefresh: 2000,

  // Server port
  port: process.env.PORT || 3000,
};

module.exports = config;
