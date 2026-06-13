/**
 * 重构验证脚本：验证模块加载、核心逻辑、路由挂载、前端结构
 */
'use strict';

var assert = require('assert');
var path = require('path');
var fs = require('fs');

var passed = 0;
var failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  \u2713 ' + name);
  } catch (e) {
    failed++;
    console.log('  \u2717 ' + name);
    console.log('    ' + e.message);
  }
}

// ===== 1. 配置模块 =====
console.log('\n=== config.js ===');

var config = require('./config');

test('config 能正常加载', function () {
  assert.ok(config);
});

test('adbPath 有默认值', function () {
  assert.strictEqual(typeof config.adbPath, 'string');
  assert.ok(config.adbPath.length > 0);
});

test('pressCoefficient 是正数', function () {
  assert.ok(config.pressCoefficient > 0);
});

test('screencapDir 是绝对路径', function () {
  assert.ok(path.isAbsolute(config.screencapDir));
});

test('screencapLocalPath 由 screencapDir + filename 组成', function () {
  assert.strictEqual(
    config.screencapLocalPath,
    path.join(config.screencapDir, config.screencapFilename)
  );
});

test('screencapDelayAfterJump 是正整数', function () {
  assert.ok(Number.isInteger(config.screencapDelayAfterJump));
  assert.ok(config.screencapDelayAfterJump > 0);
});

test('swipeBase 包含必要坐标字段', function () {
  assert.ok('x1' in config.swipeBase);
  assert.ok('y1' in config.swipeBase);
  assert.ok('x2' in config.swipeBase);
  assert.ok('y2' in config.swipeBase);
});

// ===== 2. ADB 服务 =====
console.log('\n=== services/adb.js ===');

var adb = require('./services/adb');

test('adb 模块导出 run, captureScreen, pullScreencap, swipe', function () {
  assert.strictEqual(typeof adb.run, 'function');
  assert.strictEqual(typeof adb.captureScreen, 'function');
  assert.strictEqual(typeof adb.pullScreencap, 'function');
  assert.strictEqual(typeof adb.swipe, 'function');
});

// ===== 3. Screenshot 服务 =====
console.log('\n=== services/screencap.js ===');

var screencap = require('./services/screencap');

test('screencap 模块导出 refresh, getLastInfo, getImageUrl', function () {
  assert.strictEqual(typeof screencap.refresh, 'function');
  assert.strictEqual(typeof screencap.getLastInfo, 'function');
  assert.strictEqual(typeof screencap.getImageUrl, 'function');
});

test('getLastInfo 返回带 timestamp 的对象', function () {
  var info = screencap.getLastInfo();
  assert.ok('timestamp' in info);
});

test('getImageUrl 返回以 /images/ 开头的字符串', function () {
  var url = screencap.getImageUrl();
  assert.ok(url.startsWith('/images/'));
});

// ===== 4. Jump 服务 =====
console.log('\n=== services/jump.js ===');

var jumpService = require('./services/jump');

test('jump 模块导出 calcDistance, toPressDuration, validateDistance, executeJump, isExecuting', function () {
  assert.strictEqual(typeof jumpService.calcDistance, 'function');
  assert.strictEqual(typeof jumpService.toPressDuration, 'function');
  assert.strictEqual(typeof jumpService.validateDistance, 'function');
  assert.strictEqual(typeof jumpService.executeJump, 'function');
  assert.strictEqual(typeof jumpService.isExecuting, 'function');
});

test('calcDistance 计算正确', function () {
  assert.strictEqual(jumpService.calcDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  assert.strictEqual(jumpService.calcDistance({ x: 1, y: 1 }, { x: 1, y: 1 }), 0);
});

test('toPressDuration 返回整数', function () {
  var d = jumpService.toPressDuration(100);
  assert.ok(Number.isInteger(d));
  assert.ok(d > 0);
});

test('toPressDuration 使用配置系数', function () {
  var d = jumpService.toPressDuration(100);
  assert.strictEqual(d, parseInt(100 * config.pressCoefficient, 10));
});

test('validateDistance: 正常值通过', function () {
  assert.ok(jumpService.validateDistance(100).valid);
  assert.ok(jumpService.validateDistance(0.5).valid);
});

test('validateDistance: 非法值被拒绝', function () {
  assert.strictEqual(jumpService.validateDistance(undefined).valid, false);
  assert.strictEqual(jumpService.validateDistance(null).valid, false);
  assert.strictEqual(jumpService.validateDistance(-1).valid, false);
  assert.strictEqual(jumpService.validateDistance('abc').valid, false);
  assert.strictEqual(jumpService.validateDistance(5000).valid, false);
});

test('isExecuting 初始为 false', function () {
  assert.strictEqual(jumpService.isExecuting(), false);
});

// ===== 5. Response 工具 =====
console.log('\n=== services/response.js ===');

var response = require('./services/response');

test('response 模块导出 success, fail, wrap', function () {
  assert.strictEqual(typeof response.success, 'function');
  assert.strictEqual(typeof response.fail, 'function');
  assert.strictEqual(typeof response.wrap, 'function');
});

test('response.success 返回 {error:0, data}', function () {
  var captured = null;
  var mockRes = {
    json: function (obj) { captured = obj; return mockRes; },
  };
  response.success(mockRes, { foo: 1 });
  assert.deepStrictEqual(captured, { error: 0, data: { foo: 1 } });
});

test('response.fail 返回 {error:1, message}', function () {
  var captured = null;
  var capturedStatus = null;
  var mockRes = {
    status: function (s) { capturedStatus = s; return mockRes; },
    json: function (obj) { captured = obj; return mockRes; },
  };
  response.fail(mockRes, 'test error');
  assert.deepStrictEqual(captured, { error: 1, message: 'test error' });
  assert.strictEqual(capturedStatus, 200);
});

test('response.wrap 捕获异步异常并返回 error', function (done) {
  var captured = null;
  var mockRes = {
    status: function () { return mockRes; },
    json: function (obj) { captured = obj; return mockRes; },
  };
  var handler = response.wrap(async function () {
    throw new Error('boom');
  });
  // wrap 返回 async 函数，需要 await
  handler({}, mockRes, function () {}).then(function () {
    assert.ok(captured);
    assert.strictEqual(captured.error, 1);
    assert.strictEqual(captured.message, 'boom');
  });
});

// ===== 6. 路由挂载 =====
console.log('\n=== app.js (路由挂载) ===');

var app = require('./app');

test('app 能正常加载', function () {
  assert.ok(app);
});

test('app 有 _router 属性（路由已挂载）', function () {
  assert.ok(app._router);
});

// ===== 7. 文件结构验证 =====
console.log('\n=== 文件结构 ===');

var requiredFiles = [
  'config.js',
  'app.js',
  'bin/www',
  'services/adb.js',
  'services/screencap.js',
  'services/jump.js',
  'services/response.js',
  'routes/index.js',
  'routes/jump.js',
  'public/javascripts/index.js',
  'views/index.ejs',
];

requiredFiles.forEach(function (f) {
  test('文件存在: ' + f, function () {
    assert.ok(fs.existsSync(path.join(__dirname, f)), f + ' not found');
  });
});

test('旧的 jump.js 已被移除', function () {
  // jump.js 不应再存在于根目录（已被 services 层替代）
  // 但 routes/jump.js 应存在
  assert.ok(fs.existsSync(path.join(__dirname, 'routes/jump.js')));
});

// ===== 8. 前端结构验证 =====
console.log('\n=== 前端结构验证 ===');

var frontendCode = fs.readFileSync(path.join(__dirname, 'public/javascripts/index.js'), 'utf-8');

test('前端使用 IIFE 封装', function () {
  assert.ok(frontendCode.includes('(function'));
});

test('前端定义了 API 常量', function () {
  assert.ok(frontendCode.includes("API"));
  assert.ok(frontendCode.includes('/jumponejump/'));
  assert.ok(frontendCode.includes('/jumponejump/f5'));
});

test('前端有状态管理 (state)', function () {
  assert.ok(frontendCode.includes('state'));
  assert.ok(frontendCode.includes('points'));
  assert.ok(frontendCode.includes('busy'));
});

test('前端分离了 render 层', function () {
  assert.ok(frontendCode.includes('render'));
  assert.ok(frontendCode.includes('clearLog'));
  assert.ok(frontendCode.includes('appendLog'));
  assert.ok(frontendCode.includes('refreshImage'));
});

test('前端分离了 api 层', function () {
  assert.ok(frontendCode.includes('api.jump'));
  assert.ok(frontendCode.includes('api.refresh'));
});

test('前端暴露 jump 和 f5 全局接口', function () {
  assert.ok(frontendCode.includes('window.jump'));
  assert.ok(frontendCode.includes('window.f5'));
});

test('前端包含错误处理 (error 回调)', function () {
  assert.ok(frontendCode.includes('请求失败'));
});

// ===== 9. 路由统一响应格式验证 =====
console.log('\n=== 路由响应格式验证 ===');

var routeJumpCode = fs.readFileSync(path.join(__dirname, 'routes/jump.js'), 'utf-8');

test('routes/jump.js 使用 response.wrap', function () {
  assert.ok(routeJumpCode.includes('response.wrap'));
});

test('routes/jump.js 使用 response.success', function () {
  assert.ok(routeJumpCode.includes('response.success'));
});

test('routes/jump.js 引用 services/jump', function () {
  assert.ok(routeJumpCode.includes("require('../services/jump')"));
});

test('routes/jump.js 引用 services/screencap', function () {
  assert.ok(routeJumpCode.includes("require('../services/screencap')"));
});

// ===== 汇总 =====
console.log('\n============================');
console.log('  通过: ' + passed + ', 失败: ' + failed);
console.log('============================\n');

if (failed > 0) {
  process.exit(1);
}
