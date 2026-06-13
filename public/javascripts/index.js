/**
 * 前端主控：选点状态 / 接口调用 / 页面渲染 三层分离
 */
(function () {
  'use strict';

  // ===== 常量 =====
  var API = {
    JUMP: '/jumponejump/',
    REFRESH: '/jumponejump/f5',
  };
  var POINT_LABELS = ['起点', '终点'];
  var IMAGE_PATH = '/images/jump_screencap/screencap.png';
  var REFRESH_DELAY_AFTER_JUMP = 4000;
  var REFRESH_DELAY_AFTER_F5 = 2000;

  // ===== 状态 =====
  var state = {
    points: [],       // 已选取的坐标点 [{x, y}, ...]
    busy: false,      // 是否正在请求中
  };

  // ===== DOM 引用 =====
  var $log = $('#log');
  var $screen = $('#screencap');

  // ===== 坐标工具 =====
  function getRelativePos(event) {
    event = event || window.event;
    var pageX, pageY;
    if (event.pageX != null) {
      pageX = event.pageX;
      pageY = event.pageY;
    } else {
      pageX = event.clientX + document.body.scrollLeft - document.body.clientLeft;
      pageY = event.clientY + document.body.scrollTop - document.body.clientTop;
    }
    var offset = $('#screencap_box').offset();
    return { x: pageX - offset.left, y: pageY - offset.top };
  }

  // ===== 两点距离 =====
  function calcDistance(a, b) {
    return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
  }

  // ===== 渲染层 =====
  var render = {
    clearLog: function () {
      $log.html('');
    },
    appendLog: function (text) {
      $log.append(text + '<br/>');
    },
    refreshImage: function (delay) {
      setTimeout(function () {
        $screen.attr('src', IMAGE_PATH + '?v=' + Math.random());
      }, delay);
    },
  };

  // ===== 接口调用层 =====
  var api = {
    jump: function (distance, onSuccess) {
      $.ajax({
        url: API.JUMP,
        type: 'POST',
        dataType: 'json',
        data: { distance: distance },
        success: function (result) {
          if (result.error) {
            render.appendLog('环境没配对吧，我这里是好的');
          } else {
            render.appendLog('yeah!');
            render.refreshImage(REFRESH_DELAY_AFTER_JUMP);
          }
          if (onSuccess) onSuccess(result);
        },
        error: function () {
          render.appendLog('请求失败，请检查网络');
          if (onSuccess) onSuccess(null);
        },
      });
    },

    refresh: function (onDone) {
      $.ajax({
        url: API.REFRESH,
        type: 'POST',
        dataType: 'json',
        data: {},
        success: function (result) {
          if (result.error) {
            render.appendLog('环境没配对吧，我这里是好的');
          } else {
            render.appendLog('刷新成功!');
            render.refreshImage(REFRESH_DELAY_AFTER_F5);
          }
          if (onDone) onDone(result);
        },
        error: function () {
          render.appendLog('请求失败，请检查网络');
          if (onDone) onDone(null);
        },
      });
    },
  };

  // ===== 选点逻辑（主流程） =====
  function handleScreencapClick(event) {
    if (state.busy) return;

    var pos = getRelativePos(event);
    state.points.push(pos);

    // 第一个点时清空日志
    if (state.points.length === 1) {
      render.clearLog();
    }

    render.appendLog(POINT_LABELS[state.points.length - 1] + '：' + pos.y + ' , ' + pos.x);

    // 集齐两点，发起跳跃
    if (state.points.length === 2) {
      var dist = calcDistance(state.points[0], state.points[1]);
      render.appendLog('发送模拟点击...');

      state.busy = true;
      api.jump(dist, function () {
        state.points = [];
        state.busy = false;
      });
    }
  }

  // ===== 刷新按钮 =====
  function handleRefresh() {
    if (state.busy) return;
    state.points = [];
    state.busy = true;
    api.refresh(function () {
      state.busy = false;
    });
  }

  // ===== 暴露全局接口（兼容 EJS 模板中的 onclick） =====
  window.jump = handleScreencapClick;
  window.f5 = handleRefresh;
})();
