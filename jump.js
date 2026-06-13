/**
 * Created by beiwan on 2017/12/29.
 */
const util = require('util');
const fs = require('fs');
const path = require('path');
const exec = util.promisify(require('child_process').exec);

const ADB_PATH = process.env.ADB_PATH || 'adb';
const SCREENCAP_REMOTE_PATH = '/sdcard/screencap.png';
const SCREENCAP_PATH = path.resolve('.', 'public/images/jump_screencap');

const BOOM = 4.88;

// Concurrency lock — only one operation at a time
let _busy = false;

/**
 * Error codes returned by operations.
 */
const ErrorCode = {
    OK: 0,
    INVALID_PARAM: 'INVALID_PARAM',
    ADB_NOT_CONNECTED: 'ADB_NOT_CONNECTED',
    SCREENCAP_FAILED: 'SCREENCAP_FAILED',
    PULL_FAILED: 'PULL_FAILED',
    JUMP_FAILED: 'JUMP_FAILED',
    BUSY: 'BUSY',
    INTERNAL: 'INTERNAL_ERROR',
};

function makeResult(errorCode, message, detail) {
    return { error: errorCode, message: message || '', detail: detail || '' };
}

function makeOk(message) {
    return makeResult(ErrorCode.OK, message || 'ok');
}

/**
 * Classify an exec error into a structured result.
 */
function classifyExecError(err, stage) {
    const stderr = (err.stderr || '').toString().toLowerCase();
    const msg = (err.message || '').toString().toLowerCase();
    const combined = stderr + ' ' + msg;

    if (combined.includes('device not found') || combined.includes('no devices') || combined.includes('device offline')) {
        return makeResult(ErrorCode.ADB_NOT_CONNECTED, 'ADB 设备未连接', err.message);
    }
    if (combined.includes('permission denied') || combined.includes('not found')) {
        return makeResult(ErrorCode.ADB_NOT_CONNECTED, 'ADB 权限或路径异常', err.message);
    }
    if (stage === 'screencap') {
        return makeResult(ErrorCode.SCREENCAP_FAILED, '截图命令执行失败', err.message);
    }
    if (stage === 'pull') {
        return makeResult(ErrorCode.PULL_FAILED, '截图拉取失败', err.message);
    }
    if (stage === 'swipe') {
        return makeResult(ErrorCode.JUMP_FAILED, '跳跃指令发送失败', err.message);
    }
    return makeResult(ErrorCode.INTERNAL, '未知错误', err.message);
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

const jumpGo = async (timeout) => {
    const r = Math.random() * 20;
    try {
        const { stdout } = await exec(
            `${ADB_PATH} shell input touchscreen swipe ${150 + r} ${200 + r} ${140 + r} ${100 + r} ${timeout}`
        );
        console.log('[jumpGo] swipe done:', stdout);
    } catch (err) {
        throw classifyExecError(err, 'swipe');
    }
};

const fetchScreenCap = async () => {
    try {
        await exec(`${ADB_PATH} shell screencap -p ${SCREENCAP_REMOTE_PATH}`);
        console.log('[fetchScreenCap] screencap done');
    } catch (err) {
        throw classifyExecError(err, 'screencap');
    }
};

const pullScreenCap = async () => {
    try {
        await exec(`${ADB_PATH} pull ${SCREENCAP_REMOTE_PATH} ${SCREENCAP_PATH}/screencap.png`);
        console.log('[pullScreenCap] pull done');
    } catch (err) {
        throw classifyExecError(err, 'pull');
    }
};

/**
 * Validate the distance parameter.
 * Returns the parsed number or throws a structured error.
 */
function validateDistance(distance) {
    if (distance === undefined || distance === null || distance === '') {
        throw makeResult(ErrorCode.INVALID_PARAM, '缺少 distance 参数');
    }
    const num = Number(distance);
    if (isNaN(num)) {
        throw makeResult(ErrorCode.INVALID_PARAM, 'distance 必须为数字', `收到: ${distance}`);
    }
    if (num <= 0) {
        throw makeResult(ErrorCode.INVALID_PARAM, 'distance 必须大于 0', `收到: ${num}`);
    }
    if (num > 2000) {
        throw makeResult(ErrorCode.INVALID_PARAM, 'distance 过大，请检查点击位置', `收到: ${num}`);
    }
    return num;
}

/**
 * Execute a jump with the given distance, then refresh screenshot.
 * The function properly awaits all async steps before returning.
 */
const iJump = async (distance) => {
    if (_busy) {
        throw makeResult(ErrorCode.BUSY, '上一次操作尚未完成，请稍后再试');
    }
    _busy = true;
    try {
        const validDistance = validateDistance(distance);
        const timeout = parseInt(validDistance * BOOM);

        // 1. Send swipe
        await jumpGo(timeout);

        // 2. Wait for the jump animation to settle
        await delay(2000);

        // 3. Take and pull screenshot (properly awaited now)
        await fetchScreenCap();
        await pullScreenCap();

        return makeOk('跳跃完成');
    } catch (err) {
        // If it's already a structured result, re-throw as-is
        if (err && err.error && err.error !== ErrorCode.OK) {
            throw err;
        }
        throw makeResult(ErrorCode.INTERNAL, '跳跃过程中发生未知错误', err.message || String(err));
    } finally {
        _busy = false;
    }
};

const refreshScreencap = async () => {
    if (_busy) {
        throw makeResult(ErrorCode.BUSY, '上一次操作尚未完成，请稍后再试');
    }
    _busy = true;
    try {
        await fetchScreenCap();
        await pullScreenCap();
        return makeOk('截图刷新完成');
    } catch (err) {
        if (err && err.error && err.error !== ErrorCode.OK) {
            throw err;
        }
        throw makeResult(ErrorCode.INTERNAL, '刷新截图时发生未知错误', err.message || String(err));
    } finally {
        _busy = false;
    }
};

// For testing / resetting state
const _resetBusy = () => { _busy = false; };
const _isBusy = () => _busy;

module.exports = {
    iJump,
    refreshScreencap,
    validateDistance,
    ErrorCode,
    makeResult,
    makeOk,
    _resetBusy,
    _isBusy,
};
