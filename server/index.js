#!/usr/bin/env node
/**
 * 学生评价平台 —— 同源数据服务
 *
 * 浏览器只访问网站自己的域名：静态页面 + /api/data 由本服务提供，
 * 由服务端去读写阿里云 OSS。校园网只需放行站点域名，不必放行 *.aliyuncs.com。
 *
 * 零依赖（Node 18+ 内置 fetch），可直接 `node server/index.js` 启动。
 *
 * 环境变量：
 *   PORT        监听端口，默认 3000（Render 会自动注入）
 *   OSS_URL     云端数据对象地址
 *   WRITE_TOKEN 可选写入口令；设置后 PUT 必须带 X-Data-Token 头
 *   OSS_TIMEOUT_MS 访问 OSS 的超时，默认 12000
 */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 3000;
const OSS_URL = process.env.OSS_URL ||
  "https://student-score-cal.oss-cn-hangzhou.aliyuncs.com/student-eval/data.json";
const WRITE_TOKEN = process.env.WRITE_TOKEN || "";
const OSS_TIMEOUT_MS = Number(process.env.OSS_TIMEOUT_MS) || 12000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const WEB_DIR = path.resolve(__dirname, "..", "web");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Data-Token",
    "Cache-Control": "no-store"
  };
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    ...corsHeaders(),
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("请求体过大（上限 2 MB）"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function proxyOss(method, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OSS_TIMEOUT_MS);
  try {
    const options = { method, signal: controller.signal };
    if (body !== undefined) {
      options.body = body;
      options.headers = { "Content-Type": "application/json" };
    }
    return await fetch(OSS_URL, options);
  } finally {
    clearTimeout(timer);
  }
}

async function handleApi(req, res, pathname) {
  if (pathname === "/api/health") {
    let ossHost = "custom";
    try { ossHost = new URL(OSS_URL).hostname; } catch (_error) { /* keep default */ }
    return sendJson(res, 200, {
      ok: true,
      mode: "same-origin",
      writeProtected: Boolean(WRITE_TOKEN),
      ossHost
    });
  }

  if (pathname !== "/api/data") return sendJson(res, 404, { error: "未知接口" });

  if (req.method === "GET") {
    let upstream;
    try {
      upstream = await proxyOss("GET");
    } catch (error) {
      return sendJson(res, 502, {
        error: "服务端暂时连不上云端存储（OSS），请稍后重试。",
        detail: String((error && error.message) || error)
      });
    }
    const text = await upstream.text();
    if (!upstream.ok) {
      return sendJson(res, 502, { error: `云端存储返回 HTTP ${upstream.status}`, detail: text.slice(0, 200) });
    }
    try {
      JSON.parse(text);
    } catch (_error) {
      return sendJson(res, 502, { error: "云端存储返回的不是有效 JSON，已拒绝转发。" });
    }
    res.writeHead(200, {
      ...corsHeaders(),
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": Buffer.byteLength(text)
    });
    return res.end(text);
  }

  if (req.method === "PUT" || req.method === "POST") {
    if (WRITE_TOKEN && req.headers["x-data-token"] !== WRITE_TOKEN) {
      return sendJson(res, 401, { error: "写入口令不正确，未修改云端数据。" });
    }
    let raw;
    try {
      raw = await readBody(req);
    } catch (error) {
      return sendJson(res, 413, { error: String((error && error.message) || error) });
    }
    let data;
    try {
      data = JSON.parse(raw);
    } catch (_error) {
      return sendJson(res, 400, { error: "请求体不是有效 JSON，已拒绝写入。" });
    }
    if (!data || typeof data !== "object" || !data.classes || typeof data.classes !== "object") {
      return sendJson(res, 400, { error: "数据缺少 classes 字段，已拒绝写入以免覆盖坏数据。" });
    }
    let upstream;
    try {
      upstream = await proxyOss("PUT", JSON.stringify(data));
    } catch (error) {
      return sendJson(res, 502, {
        error: "服务端暂时连不上云端存储（OSS），本机数据不受影响。",
        detail: String((error && error.message) || error)
      });
    }
    const detail = await upstream.text();
    if (!upstream.ok) {
      return sendJson(res, 502, { error: `云端保存失败 HTTP ${upstream.status}`, detail: detail.slice(0, 200) });
    }
    return sendJson(res, 200, {
      ok: true,
      bytes: Buffer.byteLength(raw),
      savedAt: new Date().toISOString()
    });
  }

  return sendJson(res, 405, { error: "不支持的请求方法" });
}

function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch (_error) {
    return sendJson(res, 400, { error: "非法路径" });
  }
  if (rel === "/" || rel === "") rel = "/index.html";
  const full = path.resolve(WEB_DIR, "." + rel);
  if (full !== WEB_DIR && !full.startsWith(WEB_DIR + path.sep)) {
    return sendJson(res, 403, { error: "禁止访问" });
  }
  fs.stat(full, (err, stat) => {
    if (err || !stat.isFile()) return sendJson(res, 404, { error: "文件不存在" });
    const ext = path.extname(full).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": [".html", ".js", ".css"].includes(ext) ? "no-cache" : "public, max-age=3600"
    });
    const stream = fs.createReadStream(full);
    stream.on("error", () => {
      if (!res.headersSent) sendJson(res, 500, { error: "读取文件失败" });
      else res.end();
    });
    stream.pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = new URL(req.url, "http://localhost").pathname;
  } catch (_error) {
    return sendJson(res, 400, { error: "非法请求" });
  }
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    return res.end();
  }
  try {
    if (pathname.startsWith("/api/")) return await handleApi(req, res, pathname);
    return serveStatic(req, res, pathname);
  } catch (error) {
    console.error("[server]", error);
    if (!res.headersSent) sendJson(res, 500, { error: "服务内部错误" });
    else res.end();
  }
});

server.listen(PORT, () => {
  console.log(`学生评价平台同源服务已启动: http://localhost:${PORT}`);
  console.log(`静态目录: ${WEB_DIR}`);
  console.log(`云端存储: ${OSS_URL}`);
  console.log(`写入口令保护: ${WRITE_TOKEN ? "已开启" : "未开启"}`);
});
