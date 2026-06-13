/**
 * Created by beiwan on 2017/12/29.
 */
var jumpPoint = [];
var jumpTip = ['起点', '终点'];
var jumpRecords = [];
var currentBoom = null;
var defaultBoom = 4.88;

var $log = $('#log');
var $screen = $('#screencap');
var $recordsList = $('#records_list');
var $boomInput = $('#boom_input');
var $calibrationStatus = $('#calibration_status');
var $screencapStatus = $('#screencap_status');
var $currentBoom = $('#current_boom');
var $defaultBoom = $('#default_boom');
var $retryLastBtn = $('#retry_last_btn');
var $clearRecordsBtn = $('#clear_records_btn');
var $refreshScreenshotBtn = $('#refresh_screenshot_btn');
var $saveBoomBtn = $('#save_boom_btn');
var $resetBoomBtn = $('#reset_boom_btn');

// Initialize on page load
$(document).ready(function() {
    loadConfig();
    renderRecords();
});

// Load config from backend
function loadConfig() {
    $.ajax({
        url: 'http://localhost:3000/jumponejump/config',
        type: 'GET',
        dataType: 'json',
        success: function(result) {
            if (result.success) {
                currentBoom = result.data.boom;
                defaultBoom = result.data.defaultBoom;
                $currentBoom.text(currentBoom.toFixed(2));
                $defaultBoom.text(defaultBoom.toFixed(2));
                $boomInput.val(currentBoom);

                // Also save to localStorage
                localStorage.setItem('jumpBoom', currentBoom);
            }
        },
        error: function() {
            // Fallback to localStorage
            var savedBoom = localStorage.getItem('jumpBoom');
            if (savedBoom) {
                currentBoom = parseFloat(savedBoom);
                $currentBoom.text(currentBoom.toFixed(2));
                $boomInput.val(currentBoom);
            } else {
                currentBoom = defaultBoom;
                $currentBoom.text(currentBoom.toFixed(2));
            }
            $defaultBoom.text(defaultBoom.toFixed(2));
        }
    });
}

// Save BOOM configuration
$saveBoomBtn.on('click', function() {
    var newBoom = parseFloat($boomInput.val());

    if (isNaN(newBoom) || newBoom <= 0) {
        showStatus($calibrationStatus, '请输入有效的系数值', 'error');
        return;
    }

    $.ajax({
        url: 'http://localhost:3000/jumponejump/config',
        type: 'POST',
        dataType: 'json',
        data: { boom: newBoom },
        success: function(result) {
            if (result.success) {
                currentBoom = newBoom;
                $currentBoom.text(currentBoom.toFixed(2));
                localStorage.setItem('jumpBoom', newBoom);
                showStatus($calibrationStatus, '系数已保存: ' + newBoom.toFixed(2), 'success');
            } else {
                showStatus($calibrationStatus, '保存失败: ' + result.error, 'error');
            }
        },
        error: function() {
            // Save to localStorage as fallback
            localStorage.setItem('jumpBoom', newBoom);
            currentBoom = newBoom;
            $currentBoom.text(currentBoom.toFixed(2));
            showStatus($calibrationStatus, '已保存到本地: ' + newBoom.toFixed(2), 'success');
        }
    });
});

// Reset BOOM to default
$resetBoomBtn.on('click', function() {
    $boomInput.val(defaultBoom);
    $.ajax({
        url: 'http://localhost:3000/jumponejump/config',
        type: 'POST',
        dataType: 'json',
        data: { boom: defaultBoom },
        success: function(result) {
            if (result.success) {
                currentBoom = defaultBoom;
                $currentBoom.text(currentBoom.toFixed(2));
                localStorage.setItem('jumpBoom', defaultBoom);
                showStatus($calibrationStatus, '已重置为默认值: ' + defaultBoom.toFixed(2), 'success');
            }
        }
    });
});

// Jump function - mark points
function jump(event) {
    var data = getXAndY(event);
    var x = data.x;
    var y = data.y;

    if (jumpPoint.length === 0) {
        $log.html('');
    }

    jumpPoint.push({x: x, y: y});
    $log.append(jumpTip[jumpPoint.length - 1] + "：" + y + " , " + x + '<br/>');

    if (jumpPoint.length === 2) {
        var start = jumpPoint[0];
        var end = jumpPoint[1];
        var distance = Math.sqrt(Math.pow((start.x - end.x), 2) + Math.pow((start.y - end.y), 2));

        $log.append('发送模拟点击...<br/>');

        executeJump(start, end, distance);
    }
}

// Execute jump with auto-refresh flow
function executeJump(start, end, distance) {
    showStatus($screencapStatus, '正在执行跳跃...', 'info');

    $.ajax({
        url: 'http://localhost:3000/jumponejump/',
        type: 'POST',
        dataType: 'json',
        data: {
            distance: distance,
            boom: currentBoom
        },
        success: function(result) {
            if (result.success) {
                var record = {
                    id: Date.now(),
                    start: start,
                    end: end,
                    distance: distance,
                    boom: result.data.boom,
                    pressDuration: result.data.pressDuration,
                    timestamp: result.data.timestamp,
                    success: true
                };

                jumpRecords.unshift(record);
                renderRecords();
                $log.append('跳跃成功! 按压时长: ' + result.data.pressDuration + 'ms<br/>');

                showStatus($screencapStatus, '跳跃成功，等待截图刷新...', 'success');

                // Auto-refresh after jump
                setTimeout(function() {
                    refreshScreenshot();
                }, 2000);

            } else {
                var record = {
                    id: Date.now(),
                    start: start,
                    end: end,
                    distance: distance,
                    boom: currentBoom,
                    pressDuration: parseInt(distance * currentBoom),
                    timestamp: new Date().toISOString(),
                    success: false,
                    error: result.error
                };

                jumpRecords.unshift(record);
                renderRecords();
                $log.append('跳跃失败: ' + result.error + '<br/>');
                showStatus($screencapStatus, '跳跃失败: ' + result.error, 'error');
            }
        },
        error: function() {
            $log.append('请求失败，请检查网络连接<br/>');
            showStatus($screencapStatus, '请求失败', 'error');
        },
        complete: function() {
            jumpPoint.length = 0;
        }
    });
}

// Refresh screenshot
function refreshScreenshot() {
    showStatus($screencapStatus, '正在刷新截图...', 'info');

    $.ajax({
        url: 'http://localhost:3000/jumponejump/f5',
        type: 'POST',
        dataType: 'json',
        data: {},
        success: function(result) {
            if (result.success) {
                setTimeout(function() {
                    $screen.attr('src', '/images/jump_screencap/screencap.png?v=' + Math.random());
                    showStatus($screencapStatus, '截图已刷新，可以开始下一跳', 'success');
                    jumpPoint.length = 0;
                }, 500);
            } else {
                showStatus($screencapStatus, '刷新失败: ' + result.error, 'error');
            }
        },
        error: function() {
            showStatus($screencapStatus, '刷新请求失败', 'error');
        }
    });
}

// Manual refresh (f5 function)
function f5() {
    jumpPoint.length = 0;
    refreshScreenshot();
}

// Render records list
function renderRecords() {
    $recordsList.empty();

    if (jumpRecords.length === 0) {
        $recordsList.html('<div class="no-records">暂无记录</div>');
        $retryLastBtn.prop('disabled', true);
        return;
    }

    $retryLastBtn.prop('disabled', false);

    jumpRecords.forEach(function(record, index) {
        var recordHtml = '<div class="record-item ' + (record.success ? 'success' : 'error') + '">' +
            '<div class="record-header">' +
                '<span class="record-id">#' + (jumpRecords.length - index) + '</span>' +
                '<span class="record-time">' + new Date(record.timestamp).toLocaleTimeString() + '</span>' +
                '<span class="record-status">' + (record.success ? '成功' : '失败') + '</span>' +
            '</div>' +
            '<div class="record-details">' +
                '<div>起点: (' + record.start.x.toFixed(1) + ', ' + record.start.y.toFixed(1) + ')</div>' +
                '<div>终点: (' + record.end.x.toFixed(1) + ', ' + record.end.y.toFixed(1) + ')</div>' +
                '<div>距离: ' + record.distance.toFixed(2) + '</div>' +
                '<div>系数: ' + record.boom.toFixed(2) + '</div>' +
                '<div>按压: ' + record.pressDuration + 'ms</div>' +
            '</div>' +
            (record.error ? '<div class="record-error">错误: ' + record.error + '</div>' : '') +
            '<div class="record-actions">' +
                '<button class="retry-btn" data-index="' + index + '">重试</button>' +
                '<button class="delete-btn" data-index="' + index + '">删除</button>' +
            '</div>' +
        '</div>';

        $recordsList.append(recordHtml);
    });
}

// Retry last jump
$retryLastBtn.on('click', function() {
    if (jumpRecords.length > 0) {
        var lastRecord = jumpRecords[0];
        executeJump(lastRecord.start, lastRecord.end, lastRecord.distance);
    }
});

// Retry specific record (delegated event)
$recordsList.on('click', '.retry-btn', function() {
    var index = $(this).data('index');
    var record = jumpRecords[index];
    executeJump(record.start, record.end, record.distance);
});

// Delete specific record (delegated event)
$recordsList.on('click', '.delete-btn', function() {
    var index = $(this).data('index');
    jumpRecords.splice(index, 1);
    renderRecords();
});

// Clear all records
$clearRecordsBtn.on('click', function() {
    if (confirm('确定要清空所有记录吗？')) {
        jumpRecords = [];
        renderRecords();
    }
});

// Refresh screenshot button
$refreshScreenshotBtn.on('click', function() {
    refreshScreenshot();
});

// Helper: Show status message
function showStatus($element, message, type) {
    $element.text(message).removeClass('success error info').addClass(type);
}

// Helper: Get X and Y coordinates
function getXAndY(event) {
    event = event || window.event;
    var mousePos = mouseCoords(event);
    var x = mousePos.x;
    var y = mousePos.y;

    var x1 = $("#screencap_box").offset().left;
    var y1 = $("#screencap_box").offset().top;

    var x2 = x - x1;
    var y2 = y - y1;
    return {x: x2, y: y2};
}

// Helper: Get mouse coordinates
function mouseCoords(event) {
    if (event.pageX || event.pageY) {
        return {x: event.pageX, y: event.pageY};
    }
    return {
        x: event.clientX + document.body.scrollLeft - document.body.clientLeft,
        y: event.clientY + document.body.scrollTop - document.body.clientTop
    };
}
