const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const COOKIE_NAME = "speak_cms_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const CONTENT_REPO_PATH = "data/cms-content.js";
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

function isVercel() {
  return Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
}

function getConfig() {
  const vercel = isVercel();
  const rawPass = (process.env.ADMIN_PASSWORD || "").trim();
  const adminPassword = rawPass || (vercel ? "" : "speak2026");
  const githubToken = (process.env.GITHUB_TOKEN || "").trim();
  const owner = (process.env.GITHUB_OWNER || "leeocopy").trim();
  const repo = (process.env.GITHUB_REPO || "spkfinal").trim();
  const branch = (process.env.GITHUB_BRANCH || "main").trim();
  const secret =
    (process.env.SESSION_SECRET || "").trim() ||
    (adminPassword ? crypto.createHash("sha256").update("speak-cms::" + adminPassword).digest("hex") : "");

  return {
    vercel,
    adminPassword,
    passwordSet: Boolean(rawPass),
    githubToken,
    githubSet: Boolean(githubToken),
    owner,
    repo,
    branch,
    secret,
    mode: githubToken ? "github" : vercel ? "unconfigured" : "local",
  };
}

function parseCookies(req) {
  const header = req.headers && req.headers.cookie ? String(req.headers.cookie) : "";
  const out = {};
  header.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  });
  return out;
}

function signToken(payloadStr, secret) {
  return crypto.createHmac("sha256", secret).update(payloadStr).digest("base64url");
}

function createSessionToken(secret) {
  const payload = JSON.stringify({
    role: "admin",
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  });
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = signToken(encoded, secret);
  return `${encoded}.${sig}`;
}

function verifySessionToken(token, secret) {
  if (!token || !secret || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expected = signToken(encoded, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return Boolean(data && data.role === "admin" && typeof data.exp === "number" && data.exp > Date.now());
  } catch {
    return false;
  }
}

function isAuthenticated(req) {
  const cfg = getConfig();
  if (!cfg.secret) return false;
  const cookies = parseCookies(req);
  return verifySessionToken(cookies[COOKIE_NAME], cfg.secret);
}

function verifyPassword(input) {
  const cfg = getConfig();
  if (!cfg.adminPassword || typeof input !== "string") return false;
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(cfg.adminPassword).digest();
  return crypto.timingSafeEqual(a, b);
}

function setSessionCookie(res, token) {
  const secure = isVercel() ? "; Secure" : "";
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
  );
}

function clearSessionCookie(res) {
  const secure = isVercel() ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
  );
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body.trim()) {
    return JSON.parse(req.body);
  }
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 6 * 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

function parseContentJs(rawJs) {
  const trimmed = String(rawJs || "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Could not parse CMS content file");
  }
  return JSON.parse(trimmed.slice(start, end + 1));
}

function serializeContentJs(contentObj) {
  return `window.SPEAK_CMS = ${JSON.stringify(contentObj, null, 2)};\n`;
}

async function githubFetch(apiPath, options = {}) {
  const cfg = getConfig();
  if (!cfg.githubToken) {
    throw new Error("GITHUB_TOKEN is not configured");
  }
  const url = `https://api.github.com${apiPath}`;
  const res = await fetch(url, {
    method: options.method || "GET",
    headers: {
      Authorization: `Bearer ${cfg.githubToken}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "speak-cms-admin",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    const err = new Error((json && json.message) || `GitHub API error (${res.status})`);
    err.status = res.status;
    err.details = json;
    throw err;
  }
  return json;
}

async function readCmsContent() {
  const cfg = getConfig();
  if (cfg.githubToken) {
    try {
      const encodedPath = CONTENT_REPO_PATH.split("/").map(encodeURIComponent).join("/");
      const data = await githubFetch(
        `/repos/${cfg.owner}/${cfg.repo}/contents/${encodedPath}?ref=${encodeURIComponent(cfg.branch)}`
      );
      const rawJs = Buffer.from(data.content || "", "base64").toString("utf8");
      return {
        content: parseContentJs(rawJs),
        sha: data.sha,
        source: "github",
      };
    } catch (err) {
      if (cfg.vercel) throw err;
    }
  }

  const localPath = path.join(PROJECT_ROOT, CONTENT_REPO_PATH);
  const rawJs = fs.readFileSync(localPath, "utf8");
  return {
    content: parseContentJs(rawJs),
    sha: null,
    source: "local",
  };
}

async function writeCmsContent(contentObj, commitMessage) {
  const cfg = getConfig();
  const serialized = serializeContentJs(contentObj);

  if (cfg.githubToken) {
    const encodedPath = CONTENT_REPO_PATH.split("/").map(encodeURIComponent).join("/");
    let sha;
    try {
      const current = await githubFetch(
        `/repos/${cfg.owner}/${cfg.repo}/contents/${encodedPath}?ref=${encodeURIComponent(cfg.branch)}`
      );
      sha = current.sha;
    } catch (err) {
      if (err.status !== 404) throw err;
    }

    const result = await githubFetch(`/repos/${cfg.owner}/${cfg.repo}/contents/${encodedPath}`, {
      method: "PUT",
      body: {
        message: commitMessage || "CMS: update site content",
        content: Buffer.from(serialized, "utf8").toString("base64"),
        branch: cfg.branch,
        ...(sha ? { sha } : {}),
      },
    });

    return {
      mode: "github",
      sha: result.content && result.content.sha,
      commitUrl: result.commit && result.commit.html_url,
    };
  }

  if (cfg.vercel) {
    throw new Error("GITHUB_TOKEN is not configured in Vercel Environment Variables.");
  }

  const localPath = path.join(PROJECT_ROOT, CONTENT_REPO_PATH);
  fs.mkdirSync(path.dirname(localPath), { recursive: true });
  fs.writeFileSync(localPath, serialized, "utf8");
  return {
    mode: "local",
    sha: null,
    commitUrl: null,
  };
}

async function uploadImageAsset(filename, contentBase64) {
  const cfg = getConfig();
  const allowedExts = new Set(["jpg", "jpeg", "png", "webp", "avif", "gif", "svg"]);
  const extMatch = String(filename || "").toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : "jpg";
  if (!allowedExts.has(ext)) {
    throw new Error("Unsupported image format. Allowed: jpg, jpeg, png, webp, avif, gif, svg.");
  }

  const cleanBase = String(filename || "image")
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "image";

  const stamp = Date.now();
  const repoRelPath = `images/uploads/${stamp}-${cleanBase}.${ext}`;
  const cleanB64 = String(contentBase64 || "").replace(/^data:[^;]+;base64,/, "").trim();
  if (!cleanB64) throw new Error("Empty image payload");

  const buffer = Buffer.from(cleanB64, "base64");
  if (buffer.length > 4 * 1024 * 1024) {
    throw new Error("Image is too large (max 4 MB after compression).");
  }

  if (cfg.githubToken) {
    const encodedPath = repoRelPath.split("/").map(encodeURIComponent).join("/");
    const result = await githubFetch(`/repos/${cfg.owner}/${cfg.repo}/contents/${encodedPath}`, {
      method: "PUT",
      body: {
        message: `CMS: upload image ${cleanBase}.${ext}`,
        content: buffer.toString("base64"),
        branch: cfg.branch,
      },
    });

    return {
      mode: "github",
      path: `./${repoRelPath}`,
      previewUrl: `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/${cfg.branch}/${repoRelPath}`,
      commitUrl: result.commit && result.commit.html_url,
    };
  }

  if (cfg.vercel) {
    throw new Error("GITHUB_TOKEN is not configured in Vercel Environment Variables.");
  }

  const localAbs = path.join(PROJECT_ROOT, repoRelPath);
  fs.mkdirSync(path.dirname(localAbs), { recursive: true });
  fs.writeFileSync(localAbs, buffer);
  return {
    mode: "local",
    path: `./${repoRelPath}`,
    previewUrl: `/${repoRelPath}`,
    commitUrl: null,
  };
}

function walkLocalImages(dir, baseDir, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkLocalImages(full, baseDir, out);
    } else if (/\.(jpe?g|png|webp|avif|gif|svg)$/i.test(entry.name)) {
      const rel = path.relative(baseDir, full).replace(/\\/g, "/");
      out.push({
        path: `./${rel}`,
        previewUrl: `/${rel}`,
        name: entry.name,
        folder: path.dirname(rel),
      });
    }
  }
  return out;
}

async function listMediaAssets() {
  const cfg = getConfig();
  if (cfg.githubToken) {
    try {
      const tree = await githubFetch(
        `/repos/${cfg.owner}/${cfg.repo}/git/trees/${encodeURIComponent(cfg.branch)}?recursive=1`
      );
      const items = (tree.tree || [])
        .filter(
          (item) =>
            item.type === "blob" &&
            item.path.startsWith("images/") &&
            /\.(jpe?g|png|webp|avif|gif|svg)$/i.test(item.path) &&
            !/-p-(500|800|1080|1600|2000|2600)\./i.test(item.path)
        )
        .map((item) => ({
          path: `./${item.path}`,
          previewUrl: `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/${cfg.branch}/${item.path}`,
          name: path.basename(item.path),
          folder: path.dirname(item.path),
        }))
        .sort((a, b) => {
          const aUp = a.folder === "images/uploads" ? 0 : 1;
          const bUp = b.folder === "images/uploads" ? 0 : 1;
          if (aUp !== bUp) return aUp - bUp;
          return a.path.localeCompare(b.path);
        });
      return { items, source: "github" };
    } catch (err) {
      if (cfg.vercel) throw err;
    }
  }

  const all = walkLocalImages(path.join(PROJECT_ROOT, "images"), PROJECT_ROOT, [])
    .filter((item) => !/-p-(500|800|1080|1600|2000|2600)\./i.test(item.name))
    .sort((a, b) => {
      const aUp = a.folder === "images/uploads" ? 0 : 1;
      const bUp = b.folder === "images/uploads" ? 0 : 1;
      if (aUp !== bUp) return aUp - bUp;
      return a.path.localeCompare(b.path);
    });
  return { items: all, source: "local" };
}

module.exports = {
  getConfig,
  isAuthenticated,
  verifyPassword,
  createSessionToken,
  setSessionCookie,
  clearSessionCookie,
  readJsonBody,
  sendJson,
  readCmsContent,
  writeCmsContent,
  uploadImageAsset,
  listMediaAssets,
};
