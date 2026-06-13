/**
 * ADB command execution layer.
 * All interactions with the ADB tool go through this module.
 */

const util = require('util');
const path = require('path');
const exec = util.promisify(require('child_process').exec);
const config = require('../config');

/**
 * Execute a swipe on the device touchscreen.
 * @param {number} duration - Swipe duration in milliseconds.
 */
async function swipe(duration) {
  const jitter = () => Math.random() * config.swipeJitter;
  const sx = config.swipeStartX + jitter();
  const sy = config.swipeStartY + jitter();
  const ex = config.swipeEndX + jitter();
  const ey = config.swipeEndY + jitter();

  const cmd = `${config.adbPath} shell input touchscreen swipe ${sx} ${sy} ${ex} ${ey} ${duration}`;
  const { stdout } = await exec(cmd);
  if (stdout) {
    console.log('[adb] swipe:', stdout.trim());
  }
}

/**
 * Take a screenshot on the device and save to the remote path.
 */
async function takeScreencap() {
  const cmd = `${config.adbPath} shell screencap -p ${config.screencapRemotePath}`;
  await exec(cmd);
  console.log('[adb] screencap taken');
}

/**
 * Pull the screenshot from the device to the local serving directory.
 */
async function pullScreencap() {
  const dest = path.join(config.screencapDir, config.screencapFilename);
  const cmd = `${config.adbPath} pull ${config.screencapRemotePath} ${dest}`;
  await exec(cmd);
  console.log('[adb] screencap pulled to', dest);
}

module.exports = {
  swipe,
  takeScreencap,
  pullScreencap,
};
