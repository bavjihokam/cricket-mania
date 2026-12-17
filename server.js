// Custom Node HTTP server hosting Next.js App Router (Webpack) + Socket.IO Real-Time Hub
const fs = require("fs");
const path = require("path");
const http = require("http");
const next = require("next");
const { attachSocketServer } = require("./server/socket.js");

function loadEnvFile(filename) {
  const fullPath = path.join(__dirname, filename);
  if (!fs.existsSync(fullPath)) return;
  const lines = fs.readFileSync(fullPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, webpack: true, hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    const server = http.createServer((req, res) => {
      if (req.url && req.url.startsWith("/socket.io")) {
        return;
      }
      handle(req, res).catch((err) => {
        console.error("[Cricket Mania Request Error]", err);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.end("Internal Server Error");
        }
      });
    });

    attachSocketServer(server);

    server.listen(port, hostname, () => {
      console.log(
        `> Cricket Mania ready on http://${hostname}:${port} (${dev ? "development" : "production"})`
      );

      // Background Live Sports Auto-Sync loop (runs safely every 15 min for free-tier 100 hits/day quota; skips unless enabled)
      const cronSecret =
        process.env.SESSION_SECRET ||
        process.env.FIREBASE_PRIVATE_KEY ||
        "cricket-mania-dev-fallback-secret-change-in-prod";

      setInterval(() => {
        fetch(`http://127.0.0.1:${port}/api/cron/sports-sync`, {
          method: "POST",
          headers: { "x-cm-cron-token": cronSecret },
        }).catch(() => {});
      }, 15 * 60_000).unref();
    });
  })
  .catch((err) => {
    console.error("[Cricket Mania Startup Failed]", err);
    process.exit(1);
  });
