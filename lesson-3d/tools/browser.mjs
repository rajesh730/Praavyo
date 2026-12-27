// Opens the Edge or Chrome that is already on the computer, without a window, and runs one job in it.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serve } from "./server.mjs";

const BROWSERS = [
  process.env.STUDIO_BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];

/** Runs `expression` in the studio page and gives back its answer. */
export async function runInBrowser(expression, { minutes = 5, page: open = "stills.html", wide = 360, high = 740, shots = [] } = {}) {
  const program = BROWSERS.find((path) => path && existsSync(path));
  if (!program) throw new Error("Microsoft Edge or Google Chrome was not found. Set STUDIO_BROWSER to its path.");
  const server = serve();
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const profile = await mkdtemp(join(tmpdir(), "lesson-3d-"));
  const child = spawn(program, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--disable-extensions", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  let timer;
  try {
    const address = await new Promise((done, fail) => {
      timer = setTimeout(() => fail(new Error(`Stopped after ${minutes} minutes`)), minutes * 60000);
      child.on("error", fail);
      child.stderr.on("data", (text) => { const found = String(text).match(/ws:\/\/[^/]+/); if (found) done(found[0].replace("ws", "http")); });
    });
    const page = (await (await fetch(`${address}/json`)).json()).find(({ type }) => type === "page");
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((done) => { socket.onopen = done; });
    const waiting = new Map();
    let last = 0;
    let loaded;
    const ready = new Promise((done) => { loaded = done; });
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.method === "Page.loadEventFired") loaded();
      waiting.get(message.id)?.(message.result);
    };
    const ask = (method, params = {}) => new Promise((done) => { last += 1; waiting.set(last, done); socket.send(JSON.stringify({ id: last, method, params })); });
    await ask("Page.enable");
    await ask("Emulation.setDeviceMetricsOverride", { width: wide, height: high, deviceScaleFactor: 1, mobile: false });
    await ask("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/${open}` });
    await ready;
    clearTimeout(timer);
    const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(`Stopped after ${minutes} minutes`)), minutes * 60000); });
    const { result, exceptionDetails } = await Promise.race([ask("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }), late]);
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    // Pictures of the page itself: `run` first, then the picture goes to `file`.
    for (const { run, file } of shots) {
      const done = await Promise.race([ask("Runtime.evaluate", { expression: run, awaitPromise: true }), late]);
      if (done.exceptionDetails) throw new Error(done.exceptionDetails.exception?.description || done.exceptionDetails.text);
      await writeFile(file, Buffer.from((await ask("Page.captureScreenshot", { format: "png" })).data, "base64"));
    }
    ask("Browser.close");
    return result.value;
  } finally {
    clearTimeout(timer);
    server.close();
    server.closeAllConnections();
    await new Promise((done) => { if (child.exitCode !== null) return done(); child.on("exit", done); setTimeout(() => { child.kill(); done(); }, 3000); });
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
}
