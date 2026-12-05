import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const port = Number(process.env.PORT || 8765);
const privatePdfs = new Map([
  'Hành trình điện tử (phiên bản chỉ có tiếng Anh).pdf',
  'English check-in voucher (for visa application) Hangzhou.pdf',
  'English check-in voucher (for visa application) Wuzhen.pdf',
  'English check-in voucher (for visa application) Shanghai.pdf',
  'Hành trình điện tử (bao gồm phiên bản tiếng Anh).pdf',
  'Phiếu nhận phòng Ashy.pdf',
  'Phiếu nhận phòng Wuzhen.pdf',
  'Phiếu nhận phòng.pdf',
  'visa/VisaCNH.pdf',
].map((file) => [path.basename(file), path.join(root, file)]));

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".md": "text/markdown; charset=utf-8",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const documents = '/trip/private-pdfs';
  if (urlPath === documents || urlPath.startsWith(documents + '/')) {
    // Serve originals only from the loopback preview and only by allowlisted name.
    const host = req.headers.host;
    if (host !== '127.0.0.1:' + port && host !== 'localhost:' + port) {
      res.writeHead(403).end();
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (urlPath === documents) {
      res.writeHead(200, { 'Content-Type': TYPES['.json'] });
      res.end(JSON.stringify([...privatePdfs].filter(([, file]) => fs.existsSync(file)).map(([name]) => name)));
      return;
    }
    const file = privatePdfs.get(urlPath.slice(documents.length + 1));
    if (!file) { res.writeHead(404).end(); return; }
    fs.readFile(file, (error, bytes) => {
      if (error) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES['.pdf'] }).end(bytes);
    });
    return;
  }
  if (urlPath === "/trip") {
    res.writeHead(302, { Location: "/trip/" });
    res.end();
    return;
  }
  const rel = urlPath === "/trip/" ? "trip/index.html" :
    urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const file = path.normalize(path.join(publicDir, rel));
  if (!file.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log("http://127.0.0.1:" + port + "/trip/  (Giang Nam PWA)");
});
