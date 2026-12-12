import http from "node:http";
import fs from "node:fs";
export function serve(local = false) {
  const files = {
    "/": "web/index.html",
    "/index.html": "web/index.html",
    "/style.css": "web/style.css",
    "/navigation.js": "web/navigation.js",
    "/account.js": "web/account.js",
    "/app.js": "web/app.js",
    "/guide.js": "web/guide.js",
    "/map.svg": "web/map.svg",
    "/vale.json": "web/vale.json",
    "/leonida.json": "web/leonida.json",
    "/demo.json": "web/demo.json",
    "/share.png": "web/share.png",
    "/site.webmanifest": "web/site.webmanifest",
    "/icon-180.png": "web/icon-180.png",
    "/icon-192.png": "web/icon-192.png",
    "/icon-512.png": "web/icon-512.png",
    "/logo.svg": "web/logo.svg",
    "/coast.svg": "web/coast.svg",
    "/keep.svg": "web/keep.svg",
    "/locales.json": "web/locales.json",
    "/core.js": "core.js",
    "/llms.txt": "llms.txt",
    "/LICENSE": "LICENSE",
  };
  const mime = {
    html: "text/html",
    css: "text/css",
    js: "text/javascript",
    png: "image/png",
    webmanifest: "application/manifest+json",
    svg: "image/svg+xml",
    json: "application/json",
  };
  return http.createServer((req, res) => {
    const p = req.url.split("?")[0];
    const file = Object.hasOwn(files, p) ? files[p] : null;
    if (!["GET", "HEAD"].includes(req.method) || (!file && p != "/games.json"))
      return res.writeHead(404).end();
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    );
    if (!file) {
      res.setHeader("Content-Type", "application/json");
      return res.end(
        JSON.stringify(
          local
            ? [
                ["GTA VI", "Leonida", 8080],
                ["The Blood of Dawnwalker", "Vale Sangora", 4747],
              ]
            : [],
        ),
      );
    }
    res.setHeader(
      "Content-Type",
      file.endsWith(".png")
        ? mime.png
        : (mime[file.split(".").pop()] || "text/plain") + "; charset=utf-8",
    );
    fs.createReadStream(new URL(file, import.meta.url))
      .on("error", () => res.destroy())
      .pipe(res);
  });
}
if (process.argv[1] === import.meta.filename) {
  const port = Number(process.env.PORT) || 4173;
  serve().listen(port, process.env.HOST || "127.0.0.1", () =>
    console.log("No Quest Left · http://localhost:" + port),
  );
}
