/**
 * Jump core logic – executes ADB swipe + screenshot capture.
 */
const util = require('util');
const fs = require('fs');
const path = require('path');
const exec = util.promisify(require('child_process').exec);

const ADB_PATH = process.env.ADB_PATH || 'adb';
const SCREENCAP_REMOTE_PATH = '/sdcard/screencap.png';
const SCREENCAP_PATH = path.resolve(__dirname, 'public/images/jump_screencap');

const BOOM = 4.88;

// ---------------------------------------------------------------------------
// Error codes – used by routes to return structured error responses
// ---------------------------------------------------------------------------
const ErrorCode = {
  OK: 0,
  INVALID_PARAM: 'INVALID_PARAM',       // distance is missing / NaN / out of range
  ADB_NOT_FOUND: 'ADB_NOT_FOUND',       // adb binary not available on PATH
  ADB_DEVICE_OFFLINE: 'ADB_DEVICE_OFFLINE', // no device connected / device offline
  SCREENCAP_FAILED: 'SCREENCAP_FAILED', // screencap command on device failed
  PULL_FAILED: 'PULL_FAILED',           // pulling the file from device failed
  SWIPE_FAILED: 'SWIPE_FAILED',         // swipe / touch command failed
  UNKNOWN: 'UNKNOWN',                   // any other unexpected error
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Promise-based delay */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Wrap exec so we always capture both stdout/stderr and translate common
 * ADB failure patterns into recognisable error objects.
 */
async function runAdb(args) {
  let result;
  try {
    result = await exec(`${ADB_PATH} ${args}`, { timeout: 15000 });
  } catch (err) {
    const msg = (err.stderr || err.message || '').toLowerCase();
    if (msg.includes('not found') || msg.includes('no such file') || err.code === 'ENOENT') {
      const e = new Error('ADB binary not found on PATH');
      e.code = ErrorCode.ADB_NOT_FOUND;
      throw e;
    }
    if (msg.includes('no devices') || msg.includes('device offline') || msg.includes('unauthorized')) {
      const e = new Error('ADB device not connected or offline');
      e.code = ErrorCode.ADB_DEVICE_OFFLINE;
      throw e;
    }
    const e = new Error(`ADB command failed: ${err.message}`);
    e.code = ErrorCode.UNKNOWN;
    throw e;
  }
  return result;
}

// ---------------------------------------------------------------------------
// Core operations
// ---------------------------------------------------------------------------

async function jumpGo(timeout) {
  const r = Math.random() * 20;
  const cmd = `shell input touchscreen swipe ${Math.round(150 + r)} ${Math.round(200 + r)} ${Math.round(140 + r)} ${Math.round(100 + r)} ${timeout}`;
  try {
    await runAdb(cmd);
  } catch (err) {
    if (!err.code) err.code = ErrorCode.SWIPE_FAILED;
    throw err;
  }
}

async function fetchScreenCap() {
  try {
    await runAdb(`shell screencap -p ${SCREENCAP_REMOTE_PATH}`);
  } catch (err) {
    if (!err.code) err.code = ErrorCode.SCREENCAP_FAILED;
    throw err;
  }
}

async function pullScreenCap() {
  try {
    await runAdb(`pull ${SCREENCAP_REMOTE_PATH} ${SCREENCAP_PATH}/screencap.png`);
  } catch (err) {
    if (!err.code) err.code = ErrorCode.PULL_FAILED;
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Validate a distance value. Returns null when valid, or an Error when not.
 */
function validateDistance(distance) {
  if (distance === undefined || distance === null || distance === '') {
    const e = new Error('distance is required');
    e.code = ErrorCode.INVALID_PARAM;
    return e;
  }
  const num = Number(distance);
  if (isNaN(num)) {
    const e = new Error(`distance must be a number, got: ${distance}`);
    e.code = ErrorCode.INVALID_PARAM;
    return e;
  }
  if (num <= 0 || num > 2000) {
    const e = new Error(`distance out of valid range (0, 2000], got: ${num}`);
    e.code = ErrorCode.INVALID_PARAM;
    return e;
  }
  return null;
}

/**
 * Perform a full jump: swipe -> wait -> screenshot -> pull.
 * The returned promise resolves only AFTER the new screenshot is on disk,
 * so the caller (the route handler) can safely tell the client to refresh.
 */
async function iJump(dist) {
  // 1. Validate input
  const validationErr = validateDistance(dist);
  if (validationErr) throw validationErr;

  const num = Number(dist);

  // 2. Execute swipe
  await jumpGo(parseInt(num * BOOM, 10));

  // 3. Wait for the game animation to finish (2 s)
  await delay(2000);

  // 4. Capture & pull new screenshot – sequentially, both awaited
  await fetchScreenCap();
  await pullScreenCap();
}

/**
 * Refresh the screenshot without jumping.
 */
async function refreshScreencap() {
  await fetchScreenCap();
  await pullScreenCap();
}

module.exports = {
  iJump,
  refreshScreencap,
  validateDistance,
  ErrorCode,
};
