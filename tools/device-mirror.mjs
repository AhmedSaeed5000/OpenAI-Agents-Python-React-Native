#!/usr/bin/env node
// ADDED: the demo window for a React Native harness. The recorder and the probe drive a browser page
// (core/engine.ts opens PROJECT.frontendUrl + route), but the app runs on the Android emulator. This
// server is that page: it shows the emulator screen live, as an emulator window does, so the demo
// segment of a clip is the real device screen. Nothing is drawn over the app.
//
//   node tools/device-mirror.mjs [--port 8309]      (start-all.sh starts it)
//
//   GET /<page-id>      the window (any path; the recorder uses the page id as the route)
//   GET /stream.mjpg    the screen as MJPEG: adb screenrecord (H.264) -> ffmpeg -> JPEG frames
//   GET /health         200 once the server is up (the device may still be booting)
//
// The device stream starts with the first viewer and stops 20 s after the last one leaves.
// screenrecord stops by itself after 180 s; it is restarted at once (the last frame stays on screen).
// Needs adb (ANDROID_HOME/platform-tools or PATH) and ffmpeg (PATH or ~/ffmpeg-static).
import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, "").split("="); return [k, v.join("=") || true]; }));
const PORT = Number(args.port || process.env.MIRROR_PORT || 8309);
// Stream size: MIRROR_SIZE, else half the device's own size (adb shell wm size), else 540x1200.
let SIZE = process.env.MIRROR_SIZE || "540x1200";
function deviceSize() {
  if (process.env.MIRROR_SIZE) return;
  try {
    const out = execFileSync(adbPath(), [...SERIAL, "shell", "wm", "size"], { timeout: 10000, encoding: "utf8" });
    const m = /(\d+)x(\d+)\s*$/.exec(out.trim().split(/\r?\n/).pop() || "");
    if (m) SIZE = `${Math.round(+m[1] / 4) * 2}x${Math.round(+m[2] / 4) * 2}`;
  } catch {}
}
// Looked up on every stream start, not once: in CI the mirror starts before ffmpeg is installed.
const exe = (name, dirs) => {
  const ext = process.platform === "win32" ? ".exe" : "";
  const path = (process.env.PATH || "").split(process.platform === "win32" ? ";" : ":");
  for (const d of [...dirs, ...path]) if (d && existsSync(join(d, name + ext))) return join(d, name + ext);
  return null;
};
const SDK = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || "";
const adbPath = () => exe("adb", [SDK && join(SDK, "platform-tools")]) || "adb";
const ffmpegPath = () => exe("ffmpeg", [join(homedir(), "ffmpeg-static")]);
const SERIAL = process.env.ANDROID_SERIAL ? ["-s", process.env.ANDROID_SERIAL] : [];

const AUD = Buffer.from([0, 0, 0, 1, 9, 0xf0]); // H.264 access unit delimiter
const clients = new Set();
let last = null; // last JPEG frame
let rec = null;
let ff = null;
let idleTimer = null;
let stopping = false;

function send(res, jpg) {
  res.write(`--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${jpg.length}\r\n\r\n`);
  res.write(jpg);
  res.write("\r\n");
}

function startStream() {
  if (ff) return;
  stopping = false;
  // One decoder thread and low_delay: ffmpeg's frame threads would hold frames back. The raw H.264
  // parser only emits a frame once the next start code arrives, and screenrecord sends nothing while
  // the screen is still, so an access-unit delimiter is written once the stream pauses: the last
  // frame shows at once instead of when the screen next changes.
  deviceSize();
  const FFMPEG = ffmpegPath();
  if (!FFMPEG) {
    console.error("ffmpeg not found (PATH or ~/ffmpeg-static): no device stream yet");
    return;
  }
  ff = spawn(FFMPEG, ["-loglevel", "error", "-threads", "1", "-flags", "low_delay", "-probesize", "32",
    "-analyzeduration", "0", "-f", "h264", "-i", "pipe:0", "-f", "image2pipe", "-vcodec", "mjpeg", "-pix_fmt", "yuvj420p", "-q:v", "3", "pipe:1"],
    { stdio: ["pipe", "pipe", "inherit"] });
  let buf = Buffer.alloc(0);
  ff.stdout.on("data", (d) => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      const s = buf.indexOf(Buffer.from([0xff, 0xd8]));
      const e = s < 0 ? -1 : buf.indexOf(Buffer.from([0xff, 0xd9]), s + 2);
      if (s < 0 || e < 0) break;
      last = buf.subarray(s, e + 2);
      buf = buf.subarray(e + 2);
      for (const c of clients) send(c, last);
    }
  });
  ff.on("error", (e) => console.error(`ffmpeg: ${e.message}`));
  ff.on("exit", () => { ff = null; if (rec) rec.kill(); });
  ff.stdin.on("error", () => {});
  const record = () => {
    if (stopping || !ff) return;
    const started = Date.now();
    rec = spawn(adbPath(), [...SERIAL, "exec-out", "screenrecord", "--output-format=h264", `--size=${SIZE}`,
      "--bit-rate=8000000", "--time-limit=180", "-"], { stdio: ["ignore", "pipe", "ignore"] });
    let idle;
    rec.stdout.on("data", (d) => {
      ff?.stdin.write(d);
      clearTimeout(idle);
      idle = setTimeout(() => ff?.stdin.write(AUD), 200); // a frame can arrive in chunks; 200 ms never splits one
    });
    rec.on("error", (e) => console.error(`adb: ${e.message}`));
    // screenrecord stops itself after 180 s: restart at once. A quick exit (no device yet): back off.
    rec.on("exit", () => { rec = null; setTimeout(record, stopping ? 0 : Date.now() - started < 3000 ? 2000 : 300); });
  };
  record();
}

function stopStream() {
  stopping = true;
  rec?.kill();
  ff?.stdin.end();
  ff?.kill();
}

const page = (title, [W, H] = SIZE.split("x").map(Number)) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>
html,body{margin:0;height:100%;background:#202124;overflow:hidden;font:13px "Segoe UI",system-ui,sans-serif;color:#e8eaed}
.win{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#2b2c2f;border:1px solid #3c4043;border-radius:8px;box-shadow:0 12px 40px rgba(0,0,0,.5)}
.bar{height:30px;display:flex;align-items:center;padding:0 12px;color:#bdc1c6;border-bottom:1px solid #3c4043}
.screen{padding:14px 18px 18px}
#device{display:block;height:calc(100vh - 140px);aspect-ratio:${W}/${H};border-radius:18px;background:#000}
#reply{display:none}
</style></head><body>
<div class="win"><div class="bar">Android Emulator - qa_pixel:5554</div>
<div class="screen"><img id="device" src="/stream.mjpg" alt=""></div></div>
<pre id="reply"></pre>
</body></html>`;

process.on("uncaughtException", (e) => console.error(`mirror: ${e.stack || e}`)); // a dead mirror fails every page

createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/health") { res.writeHead(200, { "content-type": "text/plain" }); res.end("ok"); return; }
  if (url.pathname === "/frame.jpg") {
    if (!last) { res.writeHead(503); res.end(); return; }
    res.writeHead(200, { "content-type": "image/jpeg", "cache-control": "no-store" }); res.end(last); return;
  }
  if (url.pathname === "/stream.mjpg") {
    res.writeHead(200, { "content-type": "multipart/x-mixed-replace; boundary=frame", "cache-control": "no-store", connection: "close" });
    clients.add(res);
    clearTimeout(idleTimer);
    startStream();
    if (!ff) { res.end(); clients.delete(res); return; }
    if (last) send(res, last);
    req.on("close", () => {
      clients.delete(res);
      if (!clients.size) idleTimer = setTimeout(stopStream, 20000);
    });
    return;
  }
  if (url.pathname === "/favicon.ico") { res.writeHead(204); res.end(); return; }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(page("Android Emulator"));
}).listen(PORT, () => console.log(`device mirror on http://localhost:${PORT} (adb: ${adbPath()}, ffmpeg: ${ffmpegPath() ?? "not found yet"})`));

process.on("SIGTERM", () => { stopStream(); process.exit(0); });
process.on("SIGINT", () => { stopStream(); process.exit(0); });
