/**
 * Tests for jump module and route endpoints.
 *
 * Covers:
 * 1. Input validation (invalid/empty/non-numeric distance)
 * 2. Structured error response format
 * 3. Frontend URL compatibility (relative paths)
 * 4. Concurrency protection (busy lock)
 * 5. Screenshot sync after jump (iJump properly awaits)
 */
const assert = require('assert');
const path = require('path');
const fs = require('fs');

// ─── Helpers ────────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function test(name, fn) {
    return fn()
        .then(() => {
            console.log(`  ✔ ${name}`);
            passed++;
        })
        .catch((err) => {
            console.log(`  ✖ ${name}`);
            console.log(`    ${err.message}`);
            failed++;
        });
}

// ─── 1. Input Validation Tests ──────────────────────────────────────────────

async function runValidationTests() {
    console.log('\n▸ Input Validation');
    const jump = require('../jump');

    await test('rejects empty distance', async () => {
        try {
            jump.validateDistance('');
            assert.fail('should have thrown');
        } catch (e) {
            assert.strictEqual(e.error, 'INVALID_PARAM');
            assert.ok(e.message.includes('缺少'));
        }
    });

    await test('rejects undefined distance', async () => {
        try {
            jump.validateDistance(undefined);
            assert.fail('should have thrown');
        } catch (e) {
            assert.strictEqual(e.error, 'INVALID_PARAM');
        }
    });

    await test('rejects null distance', async () => {
        try {
            jump.validateDistance(null);
            assert.fail('should have thrown');
        } catch (e) {
            assert.strictEqual(e.error, 'INVALID_PARAM');
        }
    });

    await test('rejects non-numeric string', async () => {
        try {
            jump.validateDistance('abc');
            assert.fail('should have thrown');
        } catch (e) {
            assert.strictEqual(e.error, 'INVALID_PARAM');
            assert.ok(e.message.includes('数字'));
        }
    });

    await test('rejects zero distance', async () => {
        try {
            jump.validateDistance(0);
            assert.fail('should have thrown');
        } catch (e) {
            assert.strictEqual(e.error, 'INVALID_PARAM');
            assert.ok(e.message.includes('大于 0'));
        }
    });

    await test('rejects negative distance', async () => {
        try {
            jump.validateDistance(-10);
            assert.fail('should have thrown');
        } catch (e) {
            assert.strictEqual(e.error, 'INVALID_PARAM');
        }
    });

    await test('rejects excessively large distance', async () => {
        try {
            jump.validateDistance(5000);
            assert.fail('should have thrown');
        } catch (e) {
            assert.strictEqual(e.error, 'INVALID_PARAM');
            assert.ok(e.message.includes('过大'));
        }
    });

    await test('accepts valid numeric distance', async () => {
        const result = jump.validateDistance(100);
        assert.strictEqual(result, 100);
    });

    await test('accepts valid string number distance', async () => {
        const result = jump.validateDistance('50.5');
        assert.strictEqual(result, 50.5);
    });
}

// ─── 2. Error Response Structure Tests ──────────────────────────────────────

async function runErrorStructureTests() {
    console.log('\n▸ Error Response Structure');
    const jump = require('../jump');

    await test('makeResult returns correct structure', async () => {
        const r = jump.makeResult('TEST_CODE', 'test message', 'test detail');
        assert.strictEqual(r.error, 'TEST_CODE');
        assert.strictEqual(r.message, 'test message');
        assert.strictEqual(r.detail, 'test detail');
    });

    await test('makeOk returns error: 0', async () => {
        const r = jump.makeOk('done');
        assert.strictEqual(r.error, 0);
        assert.strictEqual(r.message, 'done');
    });

    await test('ErrorCode has all expected keys', async () => {
        const expected = ['OK', 'INVALID_PARAM', 'ADB_NOT_CONNECTED', 'SCREENCAP_FAILED', 'PULL_FAILED', 'JUMP_FAILED', 'BUSY', 'INTERNAL'];
        for (const key of expected) {
            assert.ok(jump.ErrorCode[key] !== undefined, `Missing ErrorCode: ${key}`);
        }
    });

    await test('iJump with invalid param returns structured error without calling ADB', async () => {
        jump._resetBusy();
        try {
            await jump.iJump('not-a-number');
            assert.fail('should have thrown');
        } catch (e) {
            assert.strictEqual(e.error, 'INVALID_PARAM');
            assert.ok(e.message.length > 0, 'error message should not be empty');
        }
    });
}

// ─── 3. Frontend URL Compatibility Tests ────────────────────────────────────

async function runFrontendURLTests() {
    console.log('\n▸ Frontend URL Compatibility');

    await test('index.js does not hardcode localhost:3000', async () => {
        const content = fs.readFileSync(
            path.resolve(__dirname, '..', 'public', 'javascripts', 'index.js'),
            'utf8'
        );
        assert.ok(
            !content.includes('http://localhost:3000'),
            'Found hardcoded http://localhost:3000 in index.js — should use relative URLs'
        );
    });

    await test('index.js uses relative URL for jump endpoint', async () => {
        const content = fs.readFileSync(
            path.resolve(__dirname, '..', 'public', 'javascripts', 'index.js'),
            'utf8'
        );
        assert.ok(
            content.includes("url: '/jumponejump/'"),
            'Jump endpoint should use relative URL /jumponejump/'
        );
    });

    await test('index.js uses relative URL for refresh endpoint', async () => {
        const content = fs.readFileSync(
            path.resolve(__dirname, '..', 'public', 'javascripts', 'index.js'),
            'utf8'
        );
        assert.ok(
            content.includes("url: '/jumponejump/f5'"),
            'Refresh endpoint should use relative URL /jumponejump/f5'
        );
    });
}

// ─── 4. Concurrency Protection Tests ────────────────────────────────────────

async function runConcurrencyTests() {
    console.log('\n▸ Concurrency Protection');
    const jump = require('../jump');

    await test('frontend index.js has isOperating flag', async () => {
        const content = fs.readFileSync(
            path.resolve(__dirname, '..', 'public', 'javascripts', 'index.js'),
            'utf8'
        );
        assert.ok(content.includes('isOperating'), 'Frontend should have isOperating concurrency flag');
        assert.ok(content.includes("if (isOperating)"), 'Frontend should check isOperating before operations');
    });

    await test('backend rejects concurrent operations with BUSY', async () => {
        jump._resetBusy();
        // Start first operation (it will fail at ADB, but that's fine — we test the lock)
        const p1 = jump.iJump(100).catch(() => {}); // swallow ADB error

        // Give it a tick to acquire the lock
        await new Promise(r => setTimeout(r, 10));

        // Second operation should get BUSY
        try {
            await jump.iJump(100);
            assert.fail('should have thrown BUSY');
        } catch (e) {
            assert.strictEqual(e.error, 'BUSY');
        }

        // Wait for first to finish and release lock
        await p1;
        // Give it another tick for finally block
        await new Promise(r => setTimeout(r, 50));

        // Now it should accept again (but will fail at ADB)
        jump._resetBusy();
    });

    await test('lock is released after operation completes (even on error)', async () => {
        jump._resetBusy();
        try {
            await jump.iJump('bad');
        } catch (e) {
            // expected validation error
        }
        // Lock should be released
        assert.strictEqual(jump._isBusy(), false, 'Lock should be released after error');
    });
}

// ─── 5. Screenshot Sync Tests (iJump awaits properly) ───────────────────────

async function runScreenshotSyncTests() {
    console.log('\n▸ Screenshot Sync (iJump awaits properly)');

    await test('jump.js does not use bare setTimeout (must be wrapped in Promise)', async () => {
        const content = fs.readFileSync(
            path.resolve(__dirname, '..', 'jump.js'),
            'utf8'
        );
        // The old bug was: await setTimeout(async() => { ... }, 2000)
        // We should NOT see that pattern anymore
        assert.ok(
            !content.match(/await\s+setTimeout\s*\(/),
            'jump.js still contains "await setTimeout(...)" — setTimeout does not return a Promise!'
        );
    });

    await test('jump.js uses delay helper for waiting', async () => {
        const content = fs.readFileSync(
            path.resolve(__dirname, '..', 'jump.js'),
            'utf8'
        );
        assert.ok(
            content.includes('delay('),
            'jump.js should use a delay() helper that wraps setTimeout in a Promise'
        );
    });

    await test('iJump awaits fetchScreenCap and pullScreenCap sequentially', async () => {
        const content = fs.readFileSync(
            path.resolve(__dirname, '..', 'jump.js'),
            'utf8'
        );
        // Check that the iJump function body contains await fetchScreenCap and await pullScreenCap
        const iJumpMatch = content.match(/const iJump = async[\s\S]*?^\};/m);
        assert.ok(iJumpMatch, 'Could not find iJump function');
        const iJumpBody = iJumpMatch[0];
        assert.ok(iJumpBody.includes('await fetchScreenCap()'), 'iJump must await fetchScreenCap');
        assert.ok(iJumpBody.includes('await pullScreenCap()'), 'iJump must await pullScreenCap');
    });

    await test('frontend does not use setTimeout to guess screenshot timing', async () => {
        const content = fs.readFileSync(
            path.resolve(__dirname, '..', 'public', 'javascripts', 'index.js'),
            'utf8'
        );
        // The old code used setTimeout 4000ms to "guess" when screenshot is ready.
        // Now the backend returns only after screenshot is done, so frontend should reload immediately.
        assert.ok(
            !content.match(/setTimeout.*screencap/),
            'Frontend should not use setTimeout to delay screenshot reload — backend now waits'
        );
    });
}

// ─── 6. Route Error Return Structure Tests ──────────────────────────────────

async function runRouteErrorTests() {
    console.log('\n▸ Route Error Return Structure');
    const express = require('express');
    const bodyParser = require('body-parser');
    const http = require('http');
    const jump = require('../jump');
    const jumpRoute = require('../routes/jump');

    // Build a minimal app
    const app = express();
    app.use(bodyParser.json());
    app.use(bodyParser.urlencoded({ extended: false }));
    app.use('/jumponejump', jumpRoute);

    const server = http.createServer(app);

    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    function postJSON(path, body) {
        return new Promise((resolve, reject) => {
            const data = JSON.stringify(body);
            const req = http.request({
                hostname: '127.0.0.1',
                port: port,
                path: path,
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) },
            }, (res) => {
                let chunks = '';
                res.on('data', (c) => chunks += c);
                res.on('end', () => {
                    try {
                        resolve(JSON.parse(chunks));
                    } catch (e) {
                        reject(new Error('Response is not valid JSON: ' + chunks));
                    }
                });
            });
            req.on('error', reject);
            req.write(data);
            req.end();
        });
    }

    await test('POST /jumponejump/ with invalid distance returns INVALID_PARAM', async () => {
        const result = await postJSON('/jumponejump/', { distance: 'abc' });
        assert.strictEqual(result.error, 'INVALID_PARAM');
        assert.ok(result.message, 'Should have a message field');
    });

    await test('POST /jumponejump/ with empty body returns INVALID_PARAM', async () => {
        const result = await postJSON('/jumponejump/', {});
        assert.strictEqual(result.error, 'INVALID_PARAM');
    });

    await test('POST /jumponejump/ with zero distance returns INVALID_PARAM', async () => {
        const result = await postJSON('/jumponejump/', { distance: 0 });
        assert.strictEqual(result.error, 'INVALID_PARAM');
    });

    await test('error response always has error, message, detail fields', async () => {
        const result = await postJSON('/jumponejump/', { distance: 'xyz' });
        assert.ok('error' in result, 'Response should have "error" field');
        assert.ok('message' in result, 'Response should have "message" field');
        assert.ok('detail' in result, 'Response should have "detail" field');
    });

    await new Promise((resolve) => server.close(resolve));
}

// ─── Run All ────────────────────────────────────────────────────────────────

async function main() {
    console.log('═══════════════════════════════════════');
    console.log('  Jump One Jump — Test Suite');
    console.log('═══════════════════════════════════════');

    await runValidationTests();
    await runErrorStructureTests();
    await runFrontendURLTests();
    await runConcurrencyTests();
    await runScreenshotSyncTests();
    await runRouteErrorTests();

    console.log('\n═══════════════════════════════════════');
    console.log(`  Results: ${passed} passed, ${failed} failed`);
    console.log('═══════════════════════════════════════\n');

    process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
    console.error('Test runner crashed:', err);
    process.exit(2);
});
