const { isAuthenticated, listMediaAssets, sendJson } = require("./_lib/cms-utils");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  if (!isAuthenticated(req)) {
    return sendJson(res, 401, { ok: false, error: "Unauthorized" });
  }

  try {
    const result = await listMediaAssets();
    return sendJson(res, 200, { ok: true, ...result });
  } catch (err) {
    return sendJson(res, err.status || 500, {
      ok: false,
      error: err.message || "Failed to list media",
    });
  }
};
