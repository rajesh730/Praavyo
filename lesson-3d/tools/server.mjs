// Serves only this folder, and only to this computer unless `all` is asked for.
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { basename, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const HOME = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wav": "audio/wav", ".m4a": "audio/mp4", ".png": "image/png", ".woff2": "font/woff2" };

export const serve = () => createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    if (request.method === "POST" && path.startsWith("/save/")) {
      const parts = [];
      for await (const part of request) parts.push(part);
      await mkdir(join(HOME, "output"), { recursive: true });
      await writeFile(join(HOME, "output", basename(path)), Buffer.concat(parts));
      return response.end("saved");
    }
    const file = normalize(join(HOME, path === "/" ? "index.html" : path));
    if (!file.startsWith(HOME.endsWith(sep) ? HOME : HOME + sep)) return response.writeHead(403).end();
    return response.setHeader("Content-Type", TYPES[extname(file)] || "application/octet-stream").setHeader("Cache-Control", "no-store").end(await readFile(file));
  } catch {
    return response.writeHead(404).end();
  }
});
