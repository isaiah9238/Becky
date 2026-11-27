const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/api/status") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      status: "ready",
      engine: "Web Audio",
      imageProvider: process.env.GEMINI_API_KEY ? "configured" : "demo",
      videoProvider: process.env.VEO_API_KEY ? "configured" : "demo",
    }));
    return;
  }

  if (url.pathname === "/api/generate-image" && req.method === "POST") {
    readJson(req).then((body) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        id: `image-${Date.now()}`,
        status: "ready",
        prompt: body.prompt || "",
        size: body.size || "1K",
        message: "Demo cover generated locally. Connect GEMINI_API_KEY for provider output.",
      }));
    }).catch(() => sendJson(res, 400, { error: "Invalid JSON" }));
    return;
  }

  if (url.pathname === "/api/generate-video" && req.method === "POST") {
    readJson(req).then((body) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        id: `video-${Date.now()}`,
        status: "ready",
        prompt: body.prompt || "",
        ratio: body.ratio || "16:9",
        message: "Demo storyboard queued. Connect VEO_API_KEY for provider output.",
      }));
    }).catch(() => sendJson(res, 400, { error: "Invalid JSON" }));
    return;
  }

  const requested = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  const file = path.resolve(root, requested);
  if (!file.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(file, (error, data) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
});

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => { body += chunk; if (body.length > 2e6) req.destroy(); });
    req.on("end", () => {
      try { resolve(JSON.parse(body || "{}")); } catch (error) { reject(error); }
    });
  });
}

function sendJson(res, status, value) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(value));
}

server.listen(port, "127.0.0.1", () => {
  console.log(`Ingrid Studio running at http://127.0.0.1:${port}`);
});
