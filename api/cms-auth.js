const {
  getConfig,
  isAuthenticated,
  verifyPassword,
  createSessionToken,
  setSessionCookie,
  clearSessionCookie,
  readJsonBody,
  sendJson,
} = require("./_lib/cms-utils");

module.exports = async function handler(req, res) {
  const cfg = getConfig();

  if (req.method === "GET") {
    return sendJson(res, 200, {
      authenticated: isAuthenticated(req),
      configured: {
        passwordSet: cfg.vercel ? cfg.passwordSet : true,
        githubSet: cfg.githubSet,
        repo: `${cfg.owner}/${cfg.repo}`,
        branch: cfg.branch,
        mode: cfg.mode,
        vercel: cfg.vercel,
      },
    });
  }

  if (req.method === "POST") {
    if (cfg.vercel && !cfg.passwordSet) {
      return sendJson(res, 503, {
        ok: false,
        error: "ADMIN_PASSWORD is not configured yet in Vercel Environment Variables.",
      });
    }
    try {
      const body = await readJsonBody(req);
      const password = String((body && body.password) || "");
      if (!verifyPassword(password)) {
        return sendJson(res, 401, { ok: false, error: "Incorrect password." });
      }
      const token = createSessionToken(cfg.secret);
      setSessionCookie(res, token);
      return sendJson(res, 200, {
        ok: true,
        mode: cfg.mode,
        githubSet: cfg.githubSet,
      });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message || "Bad request" });
    }
  }

  if (req.method === "DELETE") {
    clearSessionCookie(res);
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 405, { ok: false, error: "Method not allowed" });
};
