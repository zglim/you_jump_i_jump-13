/**
 * Unified API response helpers.
 * Ensures all endpoints return a consistent JSON structure.
 *
 * Success: { code: 0, message: "ok", data?: ... }
 * Failure: { code: 1, message: "<error description>" }
 */

function success(res, data) {
  const body = { code: 0, message: 'ok' };
  if (data !== undefined) {
    body.data = data;
  }
  res.json(body);
}

function fail(res, err) {
  const message = (err instanceof Error) ? err.message : String(err);
  console.error('[api] error:', message);
  res.json({ code: 1, message: message });
}

module.exports = {
  success,
  fail,
};
