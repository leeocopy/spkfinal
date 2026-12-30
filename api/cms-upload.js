const { isAuthenticated, readJsonBody, uploadImageAsset, sendJson } = require("./_lib/cms-utils");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  if (!isAuthenticated(req)) {
    return sendJson(res, 401, { ok: false, error: "Unauthorized" });
  }

  try {
    const body = await readJsonBody(req);
    const { filename, contentBase64 } = body || {};
    if (!filename || !contentBase64) {
      return sendJson(res, 400, { ok: false, error: "filename and contentBase64 are required" });
    }
    const result = await uploadImageAsset(filename, contentBase64);
    return sendJson(res, 200, { ok: true, ...result });
  } catch (err) {
    return sendJson(res, err.status || 400, {
      ok: false,
      error: err.message || "Failed to upload image",
    });
  }
};
