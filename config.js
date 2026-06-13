const path = require('path');

const config = {
  // ADB 可执行文件路径（系统 PATH 中可直接调用时保持 'adb'）
  adbPath: process.env.ADB_PATH || 'adb',

  // 设备端截图临时存放路径
  screencapRemotePath: process.env.SCREENCAP_REMOTE_PATH || '/sdcard/screencap.png',

  // 本地截图存储目录
  screencapDir: path.resolve(__dirname, 'public/images/jump_screencap'),

  // 本地截图文件名
  screencapFilename: 'screencap.png',

  // 距离 → 按压时间换算系数
  pressCoefficient: parseFloat(process.env.PRESS_COEFFICIENT) || 4.88,

  // 跳跃后等待截图刷新的时间（ms）
  screencapDelayAfterJump: parseInt(process.env.SCREENCAP_DELAY_AFTER_JUMP, 10) || 2000,

  // swipe 命令的随机偏移上限（防反作弊）
  swipeRandomRange: 20,

  // swipe 基准坐标
  swipeBase: { x1: 150, y1: 200, x2: 140, y2: 100 },

  // 服务端口
  port: process.env.PORT || 3000,
};

// 派生：完整截图本地路径
config.screencapLocalPath = path.join(config.screencapDir, config.screencapFilename);

module.exports = config;
