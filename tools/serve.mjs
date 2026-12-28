// A small file server for the tests: node tools/serve.mjs <folder> <port>
import { readFile, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";

const [folder, port] = [path.resolve(process.argv[2]), Number(process.argv[3])];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".xml": "application/xml" };

http
  .createServer(async (request, response) => {
    try {
      let file = path.join(folder, decodeURIComponent(new URL(request.url, "http://x").pathname));
      if (file !== folder && !file.startsWith(folder + path.sep)) throw new Error("outside the folder");
      if ((await stat(file)).isDirectory()) file = path.join(file, "index.html");
      const body = await readFile(file);
      response.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" }).end(body);
    } catch {
      response.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
    }
  })
  .listen(port, "127.0.0.1");
