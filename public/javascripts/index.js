/**
 * Jump One Jump — Frontend Controller
 *
 * Structured into clear sections:
 *   1. State
 *   2. API layer
 *   3. Rendering helpers
 *   4. Event handlers
 *   5. Coordinate utilities
 */

// ──────────────────────────────────────────────
// 1. State
// ──────────────────────────────────────────────

var state = {
  /** @type {{x:number, y:number}[]} Currently selected jump points (max 2) */
  points: [],

  /** Whether a request is currently in-flight */
  busy: false,
};

var LABELS = ['起点', '终点'];

// ──────────────────────────────────────────────
// 2. API layer
// ──────────────────────────────────────────────

var API_BASE = location.origin + '/jumponejump';

/**
 * Send a jump request.
 * @param {number} distance - Pixel distance between start and end.
 * @param {function} onDone - Callback(success: boolean).
 */
function apiJump(distance, onDone) {
  $.ajax({
    url: API_BASE + '/',
    type: 'POST',
    dataType: 'json',
    data: { distance: distance },
    success: function (result) {
      onDone(result.code === 0);
    },
    error: function () {
      onDone(false);
    },
  });
}

/**
 * Send a screencap refresh request.
 * @param {function} onDone - Callback(success: boolean).
 */
function apiRefresh(onDone) {
  $.ajax({
    url: API_BASE + '/f5',
    type: 'POST',
    dataType: 'json',
    data: {},
    success: function (result) {
      onDone(result.code === 0);
    },
    error: function () {
      onDone(false);
    },
  });
}

// ──────────────────────────────────────────────
// 3. Rendering helpers
// ──────────────────────────────────────────────

var $log = $('#log');
var $screen = $('#screencap');

/** Append a line of text to the log panel. */
function logLine(text) {
  $log.append(text + '<br/>');
}

/** Clear the log panel. */
function logClear() {
  $log.html('');
}

/** Force-reload the screencap image (cache-busting query string). */
function reloadScreencap() {
  $screen.attr('src', '/images/jump_screencap/screencap.png?v=' + Math.random());
}

// ──────────────────────────────────────────────
// 4. Event handlers
// ──────────────────────────────────────────────

/**
 * Handle a click on the screencap image.
 * First click = start point, second click = end point → trigger jump.
 */
function jump(event) {
  if (state.busy) return;

  var pos = getRelativePosition(event);
  state.points.push(pos);

  // Log the selected point
  logLine(LABELS[state.points.length - 1] + '：' + pos.y + ' , ' + pos.x);

  if (state.points.length === 2) {
    var start = state.points[0];
    var end = state.points[1];
    var distance = Math.sqrt(Math.pow(start.x - end.x, 2) + Math.pow(start.y - end.y, 2));

    logLine('发送模拟点击...');
    state.busy = true;

    apiJump(distance, function (ok) {
      state.busy = false;
      logLine(ok ? 'yeah!' : '环境没配对吧，我这里是好的');
      // Wait for the backend screencap to be ready, then refresh the image
      setTimeout(reloadScreencap, 4000);
    });

    // Reset points for the next round
    state.points = [];
  }
}

/**
 * Manual screencap refresh (triggered by the "刷新" link).
 */
function f5() {
  if (state.busy) return;

  state.points = [];
  state.busy = true;

  apiRefresh(function (ok) {
    state.busy = false;
    logLine(ok ? '刷新成功!' : '环境没配对吧，我这里是好的');
    setTimeout(reloadScreencap, 2000);
  });
}

// ──────────────────────────────────────────────
// 5. Coordinate utilities
// ──────────────────────────────────────────────

/**
 * Get click position relative to the screencap container.
 */
function getRelativePosition(event) {
  var mouse = mouseCoords(event);
  var offset = $('#screencap_box').offset();
  return {
    x: mouse.x - offset.left,
    y: mouse.y - offset.top,
  };
}

/**
 * Normalise mouse coordinates across browsers.
 */
function mouseCoords(event) {
  if (event.pageX || event.pageY) {
    return { x: event.pageX, y: event.pageY };
  }
  return {
    x: event.clientX + document.body.scrollLeft - document.body.clientLeft,
    y: event.clientY + document.body.scrollTop - document.body.clientTop,
  };
}
