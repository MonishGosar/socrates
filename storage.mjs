import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { mkdirSync, chmodSync } from "node:fs";
import { join } from "node:path";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_TURNS = 2000;
const MAX_LESSONS = 500;
const MAX_OWNER_BYTES = 64 * 1024 * 1024;
const ROUTE =
  /^\/lessons(?:\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}))?\/?$/i;

// One process serves the private preview. Only the owner digest goes to disk.
function openStore() {
  const dir =
    process.env.SOCRATES_DATA_DIR || join(process.cwd(), ".socrates-data");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, "lessons.sqlite");
  const db = new DatabaseSync(file);
  chmodSync(file, 0o600);
  db.exec(`
    PRAGMA busy_timeout=2000;
    PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS lessons (
      owner TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL,
      updated INTEGER NOT NULL, count INTEGER NOT NULL, snapshot TEXT NOT NULL,
      PRIMARY KEY (owner, id)
    );
    CREATE INDEX IF NOT EXISTS recent ON lessons(owner, updated DESC);
  `);
  return {
    list: db.prepare(
      "SELECT id,title,updated,count FROM lessons WHERE owner=? ORDER BY updated DESC, rowid DESC",
    ),
    read: db.prepare(
      "SELECT id,title,snapshot FROM lessons WHERE owner=? AND id=?",
    ),
    remove: db.prepare("DELETE FROM lessons WHERE owner=? AND id=?"),
    usage: db.prepare(
      "SELECT COUNT(*) AS n, COALESCE(SUM(length(CAST(snapshot AS BLOB))),0) AS bytes FROM lessons WHERE owner=? AND id<>?",
    ),
    save: db.prepare(`
      INSERT INTO lessons(owner,id,title,updated,count,snapshot) VALUES(?,?,?,?,?,?)
      ON CONFLICT(owner,id) DO UPDATE SET
        title=excluded.title, updated=excluded.updated,
        count=excluded.count, snapshot=excluded.snapshot
    `),
  };
}

function requestContext(req) {
  const site = req.headers["sec-fetch-site"];
  const origin = req.headers.origin;
  const write = req.method !== "GET";
  if (site && site !== "same-origin" && !(site === "none" && !write))
    return null;
  if (!origin && write && site !== "same-origin") return null;
  const externalHost =
    req.headers["x-forwarded-host"]?.split(",")[0].trim() || req.headers.host;
  const forwardedProto = req.headers["x-forwarded-proto"]?.split(",")[0].trim();
  const secure =
    !!req.socket.encrypted ||
    forwardedProto === "https" ||
    externalHost?.endsWith(".preview.chatgpt.site") ||
    origin?.startsWith("https://") ||
    (process.env.SOCRATES_PREVIEW_ORIGIN?.startsWith("https://") &&
      req.headers.referer?.startsWith(process.env.SOCRATES_PREVIEW_ORIGIN + "/"));
  if (origin) {
    const expected =
      process.env.SOCRATES_ORIGIN ||
      (process.env.CODEX_PREVIEW_HOST
        ? "https://" + process.env.CODEX_PREVIEW_HOST
        : (secure ? "https://" : "http://") + externalHost);
    if (
      (origin !== expected &&
        (process.env.SOCRATES_ORIGIN ||
          origin !== process.env.SOCRATES_PREVIEW_ORIGIN)) ||
      (forwardedProto === "https" && !origin.startsWith("https://"))
    )
      return null;
  }
  return { secure };
}

function getOwner(req, res, secure) {
  const name = secure ? "__Host-socrates" : "socrates-local";
  const raw = req.headers.cookie
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(name + "="))
    ?.slice(name.length + 1);
  const token = /^[A-Za-z0-9_-]{43}$/.test(raw || "")
    ? raw
    : randomBytes(32).toString("base64url");
  if (!raw || raw !== token || req.method === "GET") {
    const attrs = secure
      ? "Secure; SameSite=None; Partitioned"
      : "SameSite=Strict";
    res.setHeader(
      "Set-Cookie",
      name + "=" + token + "; Path=/; Max-Age=31536000; HttpOnly; " + attrs,
    );
  }
  return createHash("sha256").update(token).digest("hex");
}

let store;
export async function handleStorage(req, res) {
  const send = (status, data) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    });
    res.end(JSON.stringify(data));
  };
  const error = (status, message) => send(status, { error: message });
  try {
    const route = ROUTE.exec(req.url.split("?")[0]);
    if (!route) return error(404, "Lesson not found.");
    const id = route[1]?.toLowerCase();
    const allow = id ? ["GET", "PUT", "DELETE"] : ["GET"];
    if (!allow.includes(req.method)) {
      res.setHeader("Allow", allow.join(", "));
      return error(405, "Unsupported method.");
    }
    const context = requestContext(req);
    if (!context) return error(403, "Open this lesson from Socrates.");
    const owner = getOwner(req, res, context.secure);
    store ??= openStore();
    if (!id) return send(200, { lessons: store.list.all(owner) });
    if (req.method === "GET") {
      const row = store.read.get(owner, id);
      if (!row) return error(404, "Lesson not found.");
      return send(200, { ...row, snapshot: JSON.parse(row.snapshot) });
    }
    if (req.method === "DELETE") {
      if (!store.remove.run(owner, id).changes)
        return error(404, "Lesson not found.");
      return send(200, { ok: true });
    }
    if (
      req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !==
      "application/json"
    )
      return error(415, "Use JSON to save a lesson.");
    if (+req.headers["content-length"] > MAX_BYTES)
      return error(413, "Lesson exceeds 2 MiB.");
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BYTES) return error(413, "Lesson exceeds 2 MiB.");
      chunks.push(chunk);
    }
    let body, snapshot;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      snapshot = JSON.stringify(body?.snapshot);
    } catch {
      return error(400, "Invalid lesson JSON.");
    }
    if (
      typeof body?.title !== "string" ||
      !body.title.trim() ||
      !Array.isArray(body.snapshot?.turns)
    )
      return error(400, "Provide a lesson title and transcript turns.");
    const count = body.snapshot.turns.length;
    if (count > MAX_TURNS)
      return error(413, "Start a new lesson after 2,000 turns.");
    const usage = store.usage.get(owner, id);
    if (
      usage.n >= MAX_LESSONS ||
      usage.bytes + Buffer.byteLength(snapshot) > MAX_OWNER_BYTES
    )
      return error(
        409,
        "Lesson storage is full. Export and remove a previous chat to make room.",
      );
    const title = Array.from(body.title.trim()).slice(0, 200).join("");
    store.save.run(owner, id, title, Date.now(), count, snapshot);
    return send(200, { ok: true });
  } catch {
    if (!res.headersSent)
      return error(503, "Lesson storage is temporarily unavailable.");
    res.end();
  }
}
