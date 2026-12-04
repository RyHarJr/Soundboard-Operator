/**
 * Local Helper Server untuk Soundboard Operator
 * Mengatasi CORS api.ryhar.my.id, mengunduh audio YouTube/TikTok,
 * menyimpannya ke folder sounds/, dan memperbarui sounds-config.js.
 */

"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const HOST = process.env.HOST || "0.0.0.0";
const PORT = Number(process.env.PORT || process.env.SERVER_PORT) || 2255;
const API_BASE = "https://api.ryhar.my.id";
const ENV_API_KEY = String(process.env.RYHAR_API_KEY || "").trim();
const ROOT_DIR = __dirname;
const CONFIG_PATH = path.join(ROOT_DIR, "sounds-config.js");
const SOUNDS_DIR = path.join(ROOT_DIR, "sounds");

const HOTKEY_POOL = [
  "1", "2", "3", "4", "5", "6", "7", "8", "9", "0",
  "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P",
  "A", "S", "D", "F", "G", "H", "J", "K", "L",
  "Z", "X", "C", "V", "B", "N", "M",
];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".mp4": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const CONFIG_HEADER = `/**
 * Konfigurasi Soundboard Lokal (Mode Offline / file://)
 *
 * Catatan:
 * - Properti \`name\` sengaja tidak diisi agar aplikasi otomatis mengambil
 *   nama default dari nama file audio masing-masing folder (contoh: "Award Musik.m4a" -> "Award Musik").
 * - Untuk menambah sound baru: buat folder baru di dalam \`sounds/<jenis>/<kategori>/<nama-folder>/\`,
 *   taruh file audio (.wav/.mp3/.ogg/.m4a) di dalamnya, lalu tambahkan entri baru di array \`sounds\` di bawah.
 * - Opsi tambahan: tambahkan \`loop: true\` pada entri sound jika ingin loop otomatis aktif sejak awal.
 */

`;

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-apikey");
  res.setHeader("Access-Control-Allow-Private-Network", "true");
}

function sendJson(res, statusCode, payload) {
  setCorsHeaders(res);
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = 32 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Payload terlalu besar."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error("Format JSON tidak valid."));
      }
    });

    req.on("error", reject);
  });
}

function detectPlatform(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || "").trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "youtu.be" ||
    host === "youtube.com" ||
    host.endsWith(".youtube.com")
  ) {
    return { platform: "youtube", url: parsed.toString() };
  }

  if (
    host === "tiktok.com" ||
    host.endsWith(".tiktok.com")
  ) {
    return { platform: "tiktok", url: parsed.toString() };
  }

  return null;
}

function toSlug(input, fallback = "sound") {
  const cleaned = String(input || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (cleaned || fallback).slice(0, 48).replace(/-+$/g, "") || fallback;
}

function sanitizeFileName(input, fallback = "Sound Baru") {
  const cleaned = String(input || "")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const base = cleaned || fallback;
  return base.slice(0, 64).trim();
}

function cleanTikTokCaption(caption) {
  return String(caption || "")
    .replace(/#[^\s#]+/g, " ")
    .replace(/@[^\s@]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pickTikTokTitle(data) {
  const musicTitle = String(data?.music_info?.title || "").trim();
  const isGenericOriginal = /^(original sound|suara asli)\b/i.test(musicTitle);

  if (musicTitle && !isGenericOriginal) {
    return musicTitle;
  }

  const cleanedCaption = cleanTikTokCaption(data?.title);
  if (cleanedCaption) {
    return cleanedCaption;
  }

  if (musicTitle) {
    return musicTitle;
  }

  return `TikTok Sound ${data?.id || Date.now()}`;
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 35000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`Respons API bukan JSON (HTTP ${response.status}).`);
    }
    if (!response.ok || json?.status === false) {
      const msg = json?.message || json?.error || `HTTP ${response.status}`;
      throw new Error(`Ryhar API error: ${msg}`);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

async function downloadAudioBuffer(audioUrl, timeoutMs = 90000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(audioUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "SoundboardOperator/1.0",
      },
    });
    if (!response.ok) {
      throw new Error(`Gagal mengunduh file audio (HTTP ${response.status}).`);
    }
    const contentType = String(response.headers.get("content-type") || "").toLowerCase();
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length < 1024) {
      throw new Error("File audio yang diunduh kosong atau tidak valid.");
    }
    return { buffer, contentType };
  } finally {
    clearTimeout(timer);
  }
}

function detectAudioExtension(buffer, contentType = "", sourceUrl = "") {
  if (buffer.length >= 12) {
    const box = buffer.subarray(4, 8).toString("ascii");
    if (box === "ftyp") return ".m4a";
    if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WAVE") {
      return ".wav";
    }
    if (buffer.subarray(0, 4).toString("ascii") === "OggS") {
      return ".ogg";
    }
    if (
      buffer.subarray(0, 3).toString("ascii") === "ID3" ||
      (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
    ) {
      return ".mp3";
    }
  }

  if (contentType.includes("mp4") || contentType.includes("m4a") || contentType.includes("aac")) return ".m4a";
  if (contentType.includes("wav")) return ".wav";
  if (contentType.includes("ogg")) return ".ogg";
  if (contentType.includes("mpeg") || contentType.includes("mp3")) return ".mp3";

  const lowerUrl = sourceUrl.toLowerCase();
  if (lowerUrl.includes(".m4a")) return ".m4a";
  if (lowerUrl.includes(".wav")) return ".wav";
  if (lowerUrl.includes(".ogg")) return ".ogg";
  return ".mp3";
}

function loadSoundsConfig() {
  const code = fs.readFileSync(CONFIG_PATH, "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox, { filename: "sounds-config.js" });
  const config = sandbox.window?.SOUNDBOARD_CONFIG;
  if (!config || !Array.isArray(config.sounds)) {
    throw new Error("Struktur sounds-config.js tidak valid.");
  }
  return config;
}

function saveSoundsConfigAtomic(config) {
  const serialized = `${CONFIG_HEADER}window.SOUNDBOARD_CONFIG = ${JSON.stringify(config, null, 2)};\n`;
  const tmpPath = `${CONFIG_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, serialized, "utf8");
  fs.renameSync(tmpPath, CONFIG_PATH);
}

function pickUniqueKey(sounds) {
  const used = new Set(
    sounds
      .map((item) => String(item.key || item.hotkey || "").trim().toUpperCase())
      .filter(Boolean)
  );
  return HOTKEY_POOL.find((key) => !used.has(key)) || "";
}

function ensureUniqueFolder(parentDir, baseSlug) {
  let candidate = baseSlug;
  let n = 2;
  while (fs.existsSync(path.join(parentDir, candidate))) {
    candidate = `${baseSlug}-${n}`;
    n += 1;
  }
  const fullDir = path.join(parentDir, candidate);
  fs.mkdirSync(fullDir, { recursive: true });
  return { folderSlug: candidate, fullDir };
}

async function handleApiDownload(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message });
  }

  const detected = detectPlatform(body.url);
  if (!detected) {
    return sendJson(res, 400, {
      ok: false,
      error: "URL tidak valid. Gunakan tautan YouTube atau TikTok.",
    });
  }

  const rawCategory = String(body.category || "").trim();
  if (!rawCategory || rawCategory.toLowerCase() === "semua") {
    return sendJson(res, 400, {
      ok: false,
      error: "Pilih kategori tujuan terlebih dahulu (bukan Semua).",
    });
  }

  const soundType = body.type === "efek" ? "efek" : "sound";
  const customName = String(body.customName || "").trim();
  const apiKey = String(req.headers["x-apikey"] || body.apiKey || ENV_API_KEY || "").trim();

  if (!apiKey) {
    return sendJson(res, 401, {
      ok: false,
      error: "API Key belum diatur. Masukkan API Key Ryhar di pengaturan.",
    });
  }

  try {
    let audioDownloadUrl = "";
    let resolvedTitle = "";

    if (detected.platform === "youtube") {
      const apiUrl = `${API_BASE}/downloader/youtube-audio?url=${encodeURIComponent(detected.url)}&quality=high`;
      const json = await fetchJsonWithTimeout(apiUrl, {
        headers: { "x-apikey": apiKey },
      });
      const data = json.data || json.result || {};
      audioDownloadUrl = data.link || data.url || "";
      resolvedTitle = customName || data.title || data.fileName?.replace(/\.[^.]+$/, "") || "YouTube Audio";
    } else {
      const apiUrl = `${API_BASE}/downloader/tiktok?url=${encodeURIComponent(detected.url)}`;
      const json = await fetchJsonWithTimeout(apiUrl, {
        headers: { "x-apikey": apiKey },
      });
      const data = json.data || json.result || {};
      audioDownloadUrl =
        data?.music_info?.play ||
        data?.music ||
        data?.play ||
        data?.hdplay ||
        data?.wmplay ||
        "";
      resolvedTitle = customName || pickTikTokTitle(data);
    }

    if (!audioDownloadUrl) {
      throw new Error("API tidak mengembalikan tautan audio untuk URL tersebut.");
    }

    const { buffer, contentType } = await downloadAudioBuffer(audioDownloadUrl);
    const ext = detectAudioExtension(buffer, contentType, audioDownloadUrl);
    const safeTitle = sanitizeFileName(resolvedTitle, detected.platform === "youtube" ? "YouTube Sound" : "TikTok Sound");

    const catSlug = toSlug(rawCategory, "umum");
    const folderBaseSlug = toSlug(safeTitle, `${detected.platform}-audio`);
    const categoryDir = path.join(SOUNDS_DIR, soundType, catSlug);
    fs.mkdirSync(categoryDir, { recursive: true });

    const { folderSlug, fullDir } = ensureUniqueFolder(categoryDir, folderBaseSlug);
    const fileName = `${safeTitle}${ext}`;
    const fullFilePath = path.join(fullDir, fileName);
    fs.writeFileSync(fullFilePath, buffer);

    const relativePath = ["sounds", soundType, catSlug, folderSlug, fileName].join("/");

    const config = loadSoundsConfig();
    const key = pickUniqueKey(config.sounds);
    const newEntry = {
      path: relativePath,
      type: soundType,
      category: rawCategory,
      key,
    };

    config.sounds.push(newEntry);
    saveSoundsConfigAtomic(config);

    return sendJson(res, 200, {
      ok: true,
      platform: detected.platform,
      displayName: safeTitle,
      sound: newEntry,
    });
  } catch (err) {
    const status = err.name === "AbortError" ? 504 : 502;
    const message =
      err.name === "AbortError"
        ? "Permintaan ke API / unduhan timeout. Coba lagi."
        : err.message || "Gagal mengunduh audio.";
    return sendJson(res, status, { ok: false, error: message });
  }
}

function resolveSafeSoundPath(relPath) {
  const normalized = String(relPath || "").trim().replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.startsWith("blob:")) {
    return null;
  }
  const resolved = path.resolve(ROOT_DIR, normalized);
  const soundsPrefix = SOUNDS_DIR.endsWith(path.sep) ? SOUNDS_DIR : SOUNDS_DIR + path.sep;
  if (!resolved.startsWith(soundsPrefix)) {
    return null;
  }
  return resolved;
}

function removeEmptyDirSafe(dirPath, minDepthUnderSounds) {
  const soundsPrefix = SOUNDS_DIR.endsWith(path.sep) ? SOUNDS_DIR : SOUNDS_DIR + path.sep;
  if (!dirPath || !dirPath.startsWith(soundsPrefix)) return false;
  const rel = path.relative(SOUNDS_DIR, dirPath);
  const segments = rel.split(path.sep).filter(Boolean);
  if (segments.length < minDepthUnderSounds) return false;
  try {
    if (fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory() && fs.readdirSync(dirPath).length === 0) {
      fs.rmdirSync(dirPath);
      return true;
    }
  } catch {
    // Ignore non-empty / permission errors on folder cleanup
  }
  return false;
}

async function handleApiDeleteSound(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message });
  }

  const rawPath = String(body.path || "").trim();
  const safeFilePath = resolveSafeSoundPath(rawPath);
  if (!safeFilePath) {
    return sendJson(res, 400, {
      ok: false,
      error: "Path audio tidak valid atau berada di luar folder sounds/.",
    });
  }

  try {
    const config = loadSoundsConfig();
    const targetNorm = rawPath.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
    const beforeCount = config.sounds.length;
    config.sounds = config.sounds.filter((item) => {
      const itemNorm = String(item.path || "").trim().replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
      return itemNorm !== targetNorm;
    });
    const removedCount = beforeCount - config.sounds.length;

    saveSoundsConfigAtomic(config);

    if (fs.existsSync(safeFilePath) && fs.statSync(safeFilePath).isFile()) {
      fs.unlinkSync(safeFilePath);
    }
    removeEmptyDirSafe(path.dirname(safeFilePath), 3);

    return sendJson(res, 200, {
      ok: true,
      deletedPath: rawPath,
      removedCount,
    });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err.message || "Gagal menghapus sound.",
    });
  }
}

async function handleApiDeleteCategory(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message });
  }

  const rawCategory = String(body.category || "").trim();
  const targetLower = rawCategory.toLowerCase();
  if (!rawCategory || targetLower === "semua" || targetLower === "all") {
    return sendJson(res, 400, {
      ok: false,
      error: "Pilih kategori spesifik yang ingin dihapus.",
    });
  }

  try {
    const config = loadSoundsConfig();
    const removedEntries = [];
    config.sounds = config.sounds.filter((item) => {
      const catLower = String(item.category || "").trim().toLowerCase();
      if (catLower === targetLower) {
        removedEntries.push(item);
        return false;
      }
      return true;
    });

    if (Array.isArray(config.categories)) {
      config.categories = config.categories.filter(
        (cat) => String(cat || "").trim().toLowerCase() !== targetLower
      );
    }

    saveSoundsConfigAtomic(config);

    const catDirsToCheck = new Set();
    const catSlug = toSlug(rawCategory, "");
    if (catSlug) {
      catDirsToCheck.add(path.join(SOUNDS_DIR, "sound", catSlug));
      catDirsToCheck.add(path.join(SOUNDS_DIR, "efek", catSlug));
    }

    for (const entry of removedEntries) {
      const safeFilePath = resolveSafeSoundPath(entry.path);
      if (safeFilePath && fs.existsSync(safeFilePath) && fs.statSync(safeFilePath).isFile()) {
        fs.unlinkSync(safeFilePath);
      }
      if (safeFilePath) {
        const soundDir = path.dirname(safeFilePath);
        removeEmptyDirSafe(soundDir, 3);
        catDirsToCheck.add(path.dirname(soundDir));
      }
    }

    for (const catDir of catDirsToCheck) {
      removeEmptyDirSafe(catDir, 2);
    }

    return sendJson(res, 200, {
      ok: true,
      category: rawCategory,
      removedSounds: removedEntries.length,
    });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err.message || "Gagal menghapus kategori.",
    });
  }
}

async function handleApiCreateCategory(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message });
  }

  const rawName = String(body.category || "").replace(/\s+/g, " ").trim().slice(0, 40);
  const lower = rawName.toLowerCase();
  if (!rawName || lower === "semua" || lower === "all" || /[<>:"/\\|?*\x00-\x1F]/.test(rawName)) {
    return sendJson(res, 400, {
      ok: false,
      error: "Nama kategori tidak valid.",
    });
  }

  const soundType = body.type === "efek" ? "efek" : "sound";

  try {
    const config = loadSoundsConfig();
    if (!Array.isArray(config.categories)) {
      config.categories = [];
    }

    const existsInCategories = config.categories.some(
      (c) => String(c || "").trim().toLowerCase() === lower
    );
    const existsInSounds = config.sounds.some(
      (s) => String(s.category || "").trim().toLowerCase() === lower
    );

    if (existsInCategories || existsInSounds) {
      return sendJson(res, 409, {
        ok: false,
        error: `Kategori "${rawName}" sudah ada.`,
      });
    }

    config.categories.push(rawName);
    saveSoundsConfigAtomic(config);

    const catSlug = toSlug(rawName, "kategori");
    const categoryDir = path.join(SOUNDS_DIR, soundType, catSlug);
    fs.mkdirSync(categoryDir, { recursive: true });
    const relativeFolder = ["sounds", soundType, catSlug].join("/");

    return sendJson(res, 200, {
      ok: true,
      category: rawName,
      folder: relativeFolder,
    });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err.message || "Gagal membuat kategori baru.",
    });
  }
}

function serveStaticFile(req, res, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400);
    res.end("Bad request");
    return;
  }

  const targetRel = decodedPath === "/" ? "index.html" : decodedPath.replace(/^\/+/, "");
  const resolved = path.resolve(ROOT_DIR, targetRel);
  if (!resolved.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.stat(resolved, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const mimeType = MIME_TYPES[ext] || "application/octet-stream";
    const totalSize = stats.size;
    const rangeHeader = req.headers.range;

    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
      if (!match) {
        res.writeHead(416, { "Content-Range": `bytes */${totalSize}` });
        res.end();
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
      if (start > end || start >= totalSize) {
        res.writeHead(416, { "Content-Range": `bytes */${totalSize}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${totalSize}`,
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
        "Content-Type": mimeType,
      });
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      fs.createReadStream(resolved, { start, end }).pipe(res);
      return;
    }

    const headers = {
      "Content-Length": totalSize,
      "Content-Type": mimeType,
      "Accept-Ranges": "bytes",
    };
    if (ext === ".html" || ext === ".js" || ext === ".css") {
      headers["Cache-Control"] = "no-cache";
    }
    res.writeHead(200, headers);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(resolved).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "OPTIONS") {
    setCorsHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/health") {
    return sendJson(res, 200, {
      ok: true,
      service: "soundboard-downloader",
      port: PORT,
    });
  }

  if (req.method === "POST" && reqUrl.pathname === "/api/download") {
    return handleApiDownload(req, res);
  }

  if (req.method === "POST" && reqUrl.pathname === "/api/delete-sound") {
    return handleApiDeleteSound(req, res);
  }

  if (req.method === "POST" && reqUrl.pathname === "/api/delete-category") {
    return handleApiDeleteCategory(req, res);
  }

  if (req.method === "POST" && reqUrl.pathname === "/api/create-category") {
    return handleApiCreateCategory(req, res);
  }

  if (req.method === "GET" || req.method === "HEAD") {
    return serveStaticFile(req, res, reqUrl.pathname);
  }

  return sendJson(res, 405, { ok: false, error: "Method not allowed" });
});

server.listen(PORT, HOST, () => {
  console.log(`Soundboard Downloader aktif di http://${HOST}:${PORT} (akses lokal: http://127.0.0.1:${PORT})`);
  console.log("API key Ryhar diterima dari browser (localStorage) atau env RYHAR_API_KEY.");
});
