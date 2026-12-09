const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT_DIR = __dirname;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const server = http.createServer((req, res) => {
  const rawPath = (req.url || "/").split("?")[0];
  if (rawPath === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }
  const requested = rawPath === "/" ? "index.html" : rawPath.replace(/^\/+/, "");
  const filePath = path.resolve(ROOT_DIR, requested);

  // Prevent directory traversal outside frontend/
  if (filePath !== ROOT_DIR && !filePath.startsWith(ROOT_DIR + path.sep)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(err.code === "ENOENT" ? 404 : 500, {
        "Content-Type": "text/plain; charset=utf-8",
      });
      res.end(err.code === "ENOENT" ? "Not Found" : "Server Error");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    });
    res.end(content);
  });
});

const BASE_PORT = Number(process.env.PORT) || 5501;

function startServer(port, attemptsLeft = 10) {
  server.once("error", (err) => {
    if (err.code === "EADDRINUSE" && attemptsLeft > 0) {
      console.log(`Port ${port} is already in use, trying port ${port + 1}...`);
      startServer(port + 1, attemptsLeft - 1);
      return;
    }
    console.error("Failed to start frontend server:", err.message);
    process.exit(1);
  });

  server.listen(port);
}

server.on("listening", () => {
  server.removeAllListeners("error");
  const actualPort = server.address().port;
  console.log(`Shopturn frontend running at http://localhost:${actualPort}`);

  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    for (const info of entries || []) {
      if (info.family === "IPv4" && !info.internal) {
        console.log(`Phone / LAN URL: http://${info.address}:${actualPort}`);
      }
    }
  }

  console.log(`Login page:  http://localhost:${actualPort}/login.html`);
  console.log(`My Orders:   http://localhost:${actualPort}/myorder.html`);
});

startServer(BASE_PORT);
