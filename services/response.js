/**
 * 统一响应工具
 */

/**
 * 成功响应
 */
function success(res, data) {
  return res.json({ error: 0, data: data || null });
}

/**
 * 失败响应
 */
function fail(res, message, statusCode) {
  const code = statusCode || 200;
  return res.status(code).json({ error: 1, message: message || 'unknown error' });
}

/**
 * 包装异步路由处理器，自动捕获异常并返回统一错误格式
 */
function wrap(fn) {
  return async function (req, res, next) {
    try {
      await fn(req, res, next);
    } catch (e) {
      console.error('[route error]', e.message);
      fail(res, e.message);
    }
  };
}

module.exports = {
  success,
  fail,
  wrap,
};
