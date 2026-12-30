const { isAuthenticated, readJsonBody, writeCmsContent, sendJson } = require("./_lib/cms-utils");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  if (!isAuthenticated(req)) {
    return sendJson(res, 401, { ok: false, error: "Unauthorized" });
  }

  try {
    const body = await readJsonBody(req);
    const content = body && body.content;
    if (!content || typeof content !== "object" || Array.isArray(content)) {
      return sendJson(res, 400, { ok: false, error: "Invalid CMS content payload" });
    }
    const message =
      typeof body.message === "string" && body.message.trim()
        ? body.message.trim().slice(0, 120)
        : "CMS: update site content";

    const result = await writeCmsContent(content, message);
    return sendJson(res, 200, { ok: true, ...result });
  } catch (err) {
    return sendJson(res, err.status || 500, {
      ok: false,
      error: err.message || "Failed to save CMS content",
    });
  }
};
