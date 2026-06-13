/**
 * Verification tests – covers:
 *   1. Request URL compatibility (no hardcoded host)
 *   2. Invalid parameter rejection
 *   3. Jump-then-screenshot sync (async correctness)
 *   4. Rapid-click / concurrency protection
 *   5. Error response structure
 *
 * Run:  node test.js
 */
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

// We need to mock child_process.exec before loading jump.js
const childProcess = require('child_process');
const originalExec = childProcess.exec;

let execCallLog = [];

childProcess.exec = function (cmd, opts, cb) {
  if (typeof opts === 'function') { cb = opts; opts = {}; }
  execCallLog.push(cmd);
  // Simulate success for all ADB commands
  if (cb) {
    process.nextTick(() => cb(null, { stdout: 'ok', stderr: '' }));
  }
};

// Now load modules
const jump = require('./jump');
const app = require('./app');

let server;
let baseUrl;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function startServer() {
  return new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
}

function stopServer() {
  return new Promise((resolve) => {
    if (server) server.close(resolve); else resolve();
  });
}

function post(path, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const url = new URL(path, baseUrl);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(data),
        },
      },
      (res) => {
        let chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString();
          try { resolve({ status: res.statusCode, body: JSON.parse(text) }); }
          catch (_) { resolve({ status: res.statusCode, body: text }); }
        });
      }
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

async function test_validateDistance() {
  console.log('  [1] validateDistance – valid values');
  assert.strictEqual(jump.validateDistance(100), null);
  assert.strictEqual(jump.validateDistance('50.5'), null);
  assert.strictEqual(jump.validateDistance(1), null);
  assert.strictEqual(jump.validateDistance(2000), null);

  console.log('  [2] validateDistance – invalid values');
  assert.notStrictEqual(jump.validateDistance(undefined), null);
  assert.notStrictEqual(jump.validateDistance(null), null);
  assert.notStrictEqual(jump.validateDistance(''), null);
  assert.notStrictEqual(jump.validateDistance('abc'), null);
  assert.notStrictEqual(jump.validateDistance(-5), null);
  assert.notStrictEqual(jump.validateDistance(0), null);
  assert.notStrictEqual(jump.validateDistance(3000), null);

  console.log('  [3] validateDistance – error codes');
  const err1 = jump.validateDistance('abc');
  assert.strictEqual(err1.code, jump.ErrorCode.INVALID_PARAM);
  const err2 = jump.validateDistance(undefined);
  assert.strictEqual(err2.code, jump.ErrorCode.INVALID_PARAM);
}

async function test_errorCodeConstants() {
  console.log('  [4] ErrorCode constants exist');
  assert.ok(jump.ErrorCode.INVALID_PARAM);
  assert.ok(jump.ErrorCode.ADB_NOT_FOUND);
  assert.ok(jump.ErrorCode.ADB_DEVICE_OFFLINE);
  assert.ok(jump.ErrorCode.SCREENCAP_FAILED);
  assert.ok(jump.ErrorCode.PULL_FAILED);
  assert.ok(jump.ErrorCode.SWIPE_FAILED);
  assert.ok(jump.ErrorCode.UNKNOWN);
}

async function test_invalidParamRoute() {
  console.log('  [5] POST /jumponejump – empty body returns INVALID_PARAM');
  const res = await post('/jumponejump', {});
  assert.strictEqual(res.body.error, 1);
  assert.strictEqual(res.body.code, 'INVALID_PARAM');
  assert.ok(res.body.message);

  console.log('  [6] POST /jumponejump – NaN distance returns INVALID_PARAM');
  const res2 = await post('/jumponejump', { distance: 'hello' });
  assert.strictEqual(res2.body.error, 1);
  assert.strictEqual(res2.body.code, 'INVALID_PARAM');

  console.log('  [7] POST /jumponejump – negative distance returns INVALID_PARAM');
  const res3 = await post('/jumponejump', { distance: -10 });
  assert.strictEqual(res3.body.error, 1);
  assert.strictEqual(res3.body.code, 'INVALID_PARAM');

  console.log('  [8] POST /jumponejump – zero distance returns INVALID_PARAM');
  const res4 = await post('/jumponejump', { distance: 0 });
  assert.strictEqual(res4.body.error, 1);
  assert.strictEqual(res4.body.code, 'INVALID_PARAM');
}

async function test_successfulJump() {
  execCallLog = [];
  console.log('  [9] POST /jumponejump – valid distance succeeds and calls ADB in order');
  const res = await post('/jumponejump', { distance: 100 });
  assert.strictEqual(res.body.error, 0);
  assert.strictEqual(res.body.message, 'ok');

  // Verify ADB was called: swipe, screencap, pull
  const hasSwipe = execCallLog.some(c => c.includes('swipe'));
  const hasScreencap = execCallLog.some(c => c.includes('screencap'));
  const hasPull = execCallLog.some(c => c.includes('pull'));
  assert.ok(hasSwipe, 'swipe command should have been called');
  assert.ok(hasScreencap, 'screencap command should have been called');
  assert.ok(hasPull, 'pull command should have been called');

  // Verify order: swipe before screencap before pull
  const swipeIdx = execCallLog.findIndex(c => c.includes('swipe'));
  const screencapIdx = execCallLog.findIndex(c => c.includes('screencap'));
  const pullIdx = execCallLog.findIndex(c => c.includes('pull'));
  assert.ok(swipeIdx < screencapIdx, 'swipe should come before screencap');
  assert.ok(screencapIdx < pullIdx, 'screencap should come before pull');
}

async function test_screenshotSync() {
  console.log('  [10] Screenshot sync – iJump awaits all steps before resolving');
  execCallLog = [];
  const start = Date.now();
  await jump.iJump(100);
  const elapsed = Date.now() - start;

  // The delay(2000) should have been awaited
  assert.ok(elapsed >= 1900, `Expected >= 1900ms (got ${elapsed}ms) – delay was not awaited`);

  // All ADB commands should have been called by the time iJump resolves
  const hasScreencap = execCallLog.some(c => c.includes('screencap'));
  const hasPull = execCallLog.some(c => c.includes('pull'));
  assert.ok(hasScreencap, 'screencap must complete before iJump resolves');
  assert.ok(hasPull, 'pull must complete before iJump resolves');
}

async function test_concurrencyProtection() {
  console.log('  [11] Concurrency – second request while first is running returns BUSY');
  execCallLog = [];

  // Fire two requests almost simultaneously
  const p1 = post('/jumponejump', { distance: 100 });
  // Small delay to ensure first request acquires the lock
  await new Promise(r => setTimeout(r, 50));
  const p2 = post('/jumponejump', { distance: 100 });

  const [r1, r2] = await Promise.all([p1, p2]);

  // One should succeed, the other should get BUSY
  const bodies = [r1.body, r2.body];
  const okCount = bodies.filter(b => b.error === 0).length;
  const busyCount = bodies.filter(b => b.error === 1 && b.code === 'BUSY').length;

  assert.ok(okCount >= 1, 'At least one request should succeed');
  assert.ok(busyCount >= 1, 'At least one concurrent request should get BUSY');
}

async function test_errorResponseStructure() {
  console.log('  [12] Error response has {error, code, message} structure');
  const res = await post('/jumponejump', { distance: 'bad' });
  assert.strictEqual(typeof res.body.error, 'number');
  assert.strictEqual(typeof res.body.code, 'string');
  assert.strictEqual(typeof res.body.message, 'string');

  console.log('  [13] Success response has {error: 0, message} structure');
  execCallLog = [];
  const res2 = await post('/jumponejump', { distance: 100 });
  assert.strictEqual(res2.body.error, 0);
  assert.strictEqual(typeof res2.body.message, 'string');
}

async function test_refreshRoute() {
  console.log('  [14] POST /jumponejump/f5 – refresh route works');
  execCallLog = [];
  const res = await post('/jumponejump/f5', {});
  assert.strictEqual(res.body.error, 0);
}

async function test_noHardcodedUrls() {
  console.log('  [15] Frontend JS has no hardcoded localhost:3000 URLs');
  const jsPath = path.join(__dirname, 'public', 'javascripts', 'index.js');
  const content = fs.readFileSync(jsPath, 'utf8');
  assert.ok(
    !content.includes('localhost:3000'),
    'Frontend still contains hardcoded localhost:3000'
  );
  assert.ok(
    !content.includes('http://localhost'),
    'Frontend still contains hardcoded http://localhost'
  );
  // Verify relative URLs are used
  assert.ok(
    content.includes("url: '/jumponejump/'"),
    'Should use relative URL for jump endpoint'
  );
  assert.ok(
    content.includes("url: '/jumponejump/f5'"),
    'Should use relative URL for refresh endpoint'
  );
}

async function test_frontendBusyLock() {
  console.log('  [16] Frontend JS has isBusy concurrency guard');
  const jsPath = path.join(__dirname, 'public', 'javascripts', 'index.js');
  const content = fs.readFileSync(jsPath, 'utf8');
  assert.ok(content.includes('isBusy'), 'Should have isBusy flag');
  assert.ok(content.includes('if (isBusy)'), 'Should check isBusy before proceeding');
}

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------

async function run() {
  console.log('\n=== Starting verification tests ===\n');
  await startServer();

  let passed = 0;
  let failed = 0;
  const tests = [
    test_validateDistance,
    test_errorCodeConstants,
    test_invalidParamRoute,
    test_successfulJump,
    test_screenshotSync,
    test_concurrencyProtection,
    test_errorResponseStructure,
    test_refreshRoute,
    test_noHardcodedUrls,
    test_frontendBusyLock,
  ];

  for (const t of tests) {
    try {
      await t();
      passed++;
    } catch (err) {
      failed++;
      console.error(`  FAIL: ${t.name}`);
      console.error(`    ${err.message}`);
    }
  }

  await stopServer();

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(2);
});
