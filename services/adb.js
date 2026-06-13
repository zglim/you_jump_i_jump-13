const util = require('util');
const exec = util.promisify(require('child_process').exec);
const config = require('../config');

/**
 * 执行 ADB 命令的底层封装
 */

/**
 * 执行一条 ADB 子命令
 * @param {string} args - ADB 参数（不含 adb 本身），如 'shell screencap -p /sdcard/screencap.png'
 * @returns {Promise<{stdout: string, stderr: string}>}
 */
async function run(args) {
  const cmd = `${config.adbPath} ${args}`;
  console.log(`[adb] ${cmd}`);
  return exec(cmd);
}

/**
 * 在设备上截图并保存到设备临时路径
 */
async function captureScreen() {
  return run(`shell screencap -p ${config.screencapRemotePath}`);
}

/**
 * 从设备拉取截图到本地
 */
async function pullScreencap() {
  return run(`pull ${config.screencapRemotePath} ${config.screencapLocalPath}`);
}

/**
 * 发送 swipe 手势（模拟按压跳跃）
 * @param {number} duration - 按压持续时间（ms）
 */
async function swipe(duration) {
  const r = Math.random() * config.swipeRandomRange;
  const { x1, y1, x2, y2 } = config.swipeBase;
  return run(
    `shell input touchscreen swipe ${x1 + r} ${y1 + r} ${x2 + r} ${y2 + r} ${duration}`
  );
}

module.exports = {
  run,
  captureScreen,
  pullScreencap,
  swipe,
};
