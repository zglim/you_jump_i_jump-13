/**
 * Front-end logic for Jump One Jump
 */
var jumpPoint = [];
var jumpTip = ['起点', '终点'];
var $log = $('#log');
var $screen = $('#screencap');

// Busy lock – prevents double-submit / rapid-click race conditions
var isBusy = false;

// ---------------------------------------------------------------------------
// Logging helpers
// ---------------------------------------------------------------------------
function logStep(msg) {
  $log.append('<span class="log-step">' + escapeHtml(msg) + '</span><br/>');
}

function logOk(msg) {
  $log.append('<span class="log-ok">' + escapeHtml(msg) + '</span><br/>');
}

function logErr(code, msg) {
  var detail = code ? '[' + code + '] ' + msg : msg;
  $log.append('<span class="log-err">' + escapeHtml(detail) + '</span><br/>');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// ---------------------------------------------------------------------------
// Screenshot refresh helper
// ---------------------------------------------------------------------------
function refreshImage() {
  $screen.attr('src', '/images/jump_screencap/screencap.png?v=' + Math.random());
}

// ---------------------------------------------------------------------------
// Human-readable error messages by code
// ---------------------------------------------------------------------------
var errorMessages = {
  'INVALID_PARAM': '参数错误：距离值不合法',
  'ADB_NOT_FOUND': '环境错误：未找到 ADB 命令',
  'ADB_DEVICE_OFFLINE': '设备错误：手机未连接或已离线',
  'SCREENCAP_FAILED': '截图失败：无法在设备上截屏',
  'PULL_FAILED': '传输失败：无法从设备拉取截图',
  'SWIPE_FAILED': '操作失败：模拟触摸滑动失败',
  'BUSY': '操作冲突：上一次操作尚未完成',
  'UNKNOWN': '未知错误：服务端内部异常',
};

function describeError(code, serverMsg) {
  var base = errorMessages[code] || ('未知错误 (' + code + ')');
  if (serverMsg) base += ' – ' + serverMsg;
  return base;
}

// ---------------------------------------------------------------------------
// Jump handler (click on screencap)
// ---------------------------------------------------------------------------
function jump(event) {
  // Ignore clicks while an operation is in progress
  if (isBusy) {
    logStep('请等待当前操作完成...');
    return;
  }

  var data = getXAndY(event);
  var x = data.x;
  var y = data.y;

  if (jumpPoint.length === 0) {
    $log.html('');
  }

  jumpPoint.push({ x: x, y: y });
  logStep(jumpTip[jumpPoint.length - 1] + '：y=' + y + ', x=' + x);

  if (jumpPoint.length === 2) {
    var start = jumpPoint[0];
    var end = jumpPoint[1];
    var distance = Math.sqrt(Math.pow(start.x - end.x, 2) + Math.pow(start.y - end.y, 2));

    logStep('距离 = ' + distance.toFixed(2) + '，发送跳跃指令...');
    isBusy = true;

    $.ajax({
      url: '/jumponejump/',
      type: 'POST',
      dataType: 'json',
      data: { distance: distance },
      success: function (result) {
        if (result.error) {
          logErr(result.code, describeError(result.code, result.message));
        } else {
          logOk('跳跃完成，正在刷新截图...');
          refreshImage();
        }
      },
      error: function (xhr, status, err) {
        logErr(null, '网络请求失败: ' + status);
      },
      complete: function () {
        isBusy = false;
        jumpPoint.length = 0;
      },
    });

    // Reset points immediately so the user can plan the next jump
    jumpPoint.length = 0;
  }
}

// ---------------------------------------------------------------------------
// Refresh handler (manual refresh button)
// ---------------------------------------------------------------------------
function f5() {
  if (isBusy) {
    logStep('请等待当前操作完成...');
    return;
  }

  jumpPoint.length = 0;
  $log.html('');
  logStep('正在刷新截图...');
  isBusy = true;

  $.ajax({
    url: '/jumponejump/f5',
    type: 'POST',
    dataType: 'json',
    data: {},
    success: function (result) {
      if (result.error) {
        logErr(result.code, describeError(result.code, result.message));
      } else {
        logOk('截图已刷新');
        refreshImage();
      }
    },
    error: function (xhr, status, err) {
      logErr(null, '网络请求失败: ' + status);
    },
    complete: function () {
      isBusy = false;
    },
  });
}

// ---------------------------------------------------------------------------
// Coordinate helpers
// ---------------------------------------------------------------------------
function getXAndY(event) {
  event = event || window.event;
  var mousePos = mouseCoords(event);
  var x1 = $('#screencap_box').offset().left;
  var y1 = $('#screencap_box').offset().top;
  return { x: mousePos.x - x1, y: mousePos.y - y1 };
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
