import http from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readJson } from "./scripts/lib.js";
import { publishData } from "./scripts/publish.js";
import { PATHS } from "./config.js";

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || 3000);
const ADMIN_KEY = process.env.ADMIN_KEY;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";

if (!ADMIN_KEY) {
  console.warn("WARNING: ADMIN_KEY is not set. Admin routes will be disabled.");
}

let operationRunning = false;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);

  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": ALLOWED_ORIGIN,
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type,x-admin-key",
    "cache-control": "no-store"
  });

  res.end(body);
}

function authorized(req) {
  return Boolean(ADMIN_KEY) &&
    req.headers["x-admin-key"] === ADMIN_KEY;
}

async function readBody(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 1_000_000) {
      throw new Error("Request body too large");
    }
  }
  return body ? JSON.parse(body) : {};
}

async function runSync() {
  if (operationRunning) {
    throw new Error("Another hymnal operation is already running");
  }

  operationRunning = true;

  try {
    const npm = process.platform === "win32" ? "npm.cmd" : "npm";

    const { stdout, stderr } = await execFileAsync(
      npm,
      ["run", "sync"],
      {
        cwd: path.dirname(fileURLToPath(import.meta.url)),
        maxBuffer: 10 * 1024 * 1024
      }
    );

    return {
      stdout,
      stderr,
      changes: await readJson(
        path.join(PATHS.data, "change-report.json")
      )
    };
  } finally {
    operationRunning = false;
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": ALLOWED_ORIGIN,
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "content-type,x-admin-key"
    });
    return res.end();
  }

  try {
    if (req.method === "GET" && req.url === "/health") {
      return sendJson(res, 200, {
        ok: true,
        running: operationRunning,
        service: "cac-hymnal-data"
      });
    }

    if (req.method === "GET" && req.url === "/admin/changes") {
      if (!authorized(req)) {
        return sendJson(res, 401, { error: "Unauthorized" });
      }

      try {
        const report = await readJson(
          path.join(PATHS.data, "change-report.json")
        );
        return sendJson(res, 200, report);
      } catch {
        return sendJson(res, 404, {
          error: "No change report available"
        });
      }
    }

    if (
      req.method === "POST" &&
      req.url === "/admin/sync"
    ) {
      if (!authorized(req)) {
        return sendJson(res, 401, { error: "Unauthorized" });
      }

      const result = await runSync();

      return sendJson(res, 200, {
        ok: true,
        ...result
      });
    }

    if (
      req.method === "POST" &&
      req.url === "/admin/publish"
    ) {
      if (!authorized(req)) {
        return sendJson(res, 401, { error: "Unauthorized" });
      }

      if (operationRunning) {
        return sendJson(res, 409, {
          error: "Another hymnal operation is already running"
        });
      }

      const result = await publishData();

      return sendJson(res, 200, {
        ok: true,
        ...result
      });
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (error) {
    console.error(error);

    return sendJson(res, 500, {
      ok: false,
      error: error.message
    });
  }
});

server.listen(PORT, () => {
  console.log(`CAC Hymnal admin server listening on :${PORT}`);
});
