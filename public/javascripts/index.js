/**
 * Created by beiwan on 2017/12/29.
 */
var jumpPoint = [];
var jumpTip = ['起点', '终点'];
var $log = $('#log');
var $screen = $('#screencap');
var isOperating = false; // Frontend concurrency lock

/**
 * Append a styled log line with timestamp.
 */
function logInfo(msg) {
    $log.append('<div class="log-info">[' + timeNow() + '] ' + msg + '</div>');
}
function logSuccess(msg) {
    $log.append('<div class="log-success">[' + timeNow() + '] ✔ ' + msg + '</div>');
}
function logError(code, msg, detail) {
    var text = '✖ ' + msg;
    if (code) text += ' <span class="log-code">(' + code + ')</span>';
    if (detail) text += '<br/><span class="log-detail">详情: ' + detail + '</span>';
    $log.append('<div class="log-error">[' + timeNow() + '] ' + text + '</div>');
}
function logStep(step) {
    $log.append('<div class="log-step">[' + timeNow() + '] ▸ ' + step + '</div>');
}
function timeNow() {
    var d = new Date();
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
}

/**
 * Map error codes to user-friendly messages.
 */
function friendlyError(result) {
    var code = result.error;
    var msg = result.message || '未知错误';
    var detail = result.detail || '';

    var map = {
        'INVALID_PARAM': '参数不合法',
        'ADB_NOT_CONNECTED': 'ADB 设备未连接，请检查手机连接',
        'SCREENCAP_FAILED': '设备截图失败',
        'PULL_FAILED': '截图文件拉取失败',
        'JUMP_FAILED': '跳跃指令发送失败',
        'BUSY': '操作正在进行中，请等待完成',
        'INTERNAL_ERROR': '服务端内部错误',
    };

    return {
        code: code,
        friendly: map[code] || msg,
        detail: detail,
    };
}

/**
 * Reload the screenshot image (with cache-bust).
 */
function reloadScreen() {
    $screen.attr('src', '/images/jump_screencap/screencap.png?v=' + Date.now());
}

/**
 * Execute a jump via the backend API.
 */
function doJump(distance) {
    if (isOperating) {
        logError('BUSY', '上一次操作尚未完成，请勿重复点击');
        return;
    }
    isOperating = true;

    logStep('发送跳跃指令… (距离: ' + distance.toFixed(1) + ')');

    $.ajax({
        url: '/jumponejump/',
        type: 'POST',
        dataType: 'json',
        contentType: 'application/json',
        data: JSON.stringify({ distance: distance }),
        success: function (result) {
            if (result.error === 0) {
                logSuccess('跳跃完成，正在刷新截图…');
                reloadScreen();
            } else {
                var e = friendlyError(result);
                logError(e.code, e.friendly, e.detail);
            }
        },
        error: function (xhr, status, err) {
            logError('NETWORK', '网络请求失败: ' + status, err || '');
        },
        complete: function () {
            isOperating = false;
        },
    });
}

/**
 * Refresh screencap only (via backend).
 */
function doRefresh() {
    if (isOperating) {
        logError('BUSY', '上一次操作尚未完成，请勿重复点击');
        return;
    }
    isOperating = true;

    jumpPoint.length = 0;
    logStep('正在刷新截图…');

    $.ajax({
        url: '/jumponejump/f5',
        type: 'POST',
        dataType: 'json',
        contentType: 'application/json',
        data: '{}',
        success: function (result) {
            if (result.error === 0) {
                logSuccess('截图刷新成功');
                reloadScreen();
            } else {
                var e = friendlyError(result);
                logError(e.code, e.friendly, e.detail);
            }
        },
        error: function (xhr, status, err) {
            logError('NETWORK', '网络请求失败: ' + status, err || '');
        },
        complete: function () {
            isOperating = false;
        },
    });
}

/**
 * Main click handler on the screenshot image.
 */
function jump(event) {
    if (isOperating) {
        logError('BUSY', '操作进行中，请等待完成后再点击');
        return;
    }

    var data = getXAndY(event);
    var x = data.x;
    var y = data.y;

    if (jumpPoint.length === 0) {
        $log.html('');
    }

    jumpPoint.push({ x: x, y: y });

    logInfo(jumpTip[jumpPoint.length - 1] + '：x=' + x.toFixed(1) + ', y=' + y.toFixed(1));

    if (jumpPoint.length === 2) {
        var start = jumpPoint[0];
        var end = jumpPoint[1];
        var distance = Math.sqrt(Math.pow(start.x - end.x, 2) + Math.pow(start.y - end.y, 2));

        if (distance <= 0) {
            logError('INVALID_PARAM', '起终点距离为 0，请重新选择');
            jumpPoint.length = 0;
            return;
        }

        logInfo('计算距离: ' + distance.toFixed(1) + 'px');
        jumpPoint.length = 0;

        doJump(distance);
    }
}

function f5() {
    doRefresh();
}

function getXAndY(event) {
    event = event || window.event;
    var mousePos = mouseCoords(event);
    var x = mousePos.x;
    var y = mousePos.y;

    var x1 = $('#screencap_box').offset().left;
    var y1 = $('#screencap_box').offset().top;

    var x2 = x - x1;
    var y2 = y - y1;
    return { x: x2, y: y2 };
}

function mouseCoords(event) {
    if (event.pageX || event.pageY) {
        return { x: event.pageX, y: event.pageY };
    }
    return {
        x: event.clientX + document.body.scrollLeft - document.body.clientLeft,
        y: event.clientY + document.body.scrollTop - document.body.clientTop,
    };
}
