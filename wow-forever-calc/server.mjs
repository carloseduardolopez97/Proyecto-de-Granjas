import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL(".", import.meta.url));
const puerto = Number(process.env.PORT) || 5180;

const tipos = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function resolver(urlPath) {
  const limpia = normalize(decodeURIComponent(urlPath)).replace(/^([/\\])+/, "");
  const base = limpia.startsWith(`data${sep}`) ? raiz : join(raiz, "public");
  const archivo = limpia === "" ? "index.html" : limpia;
  const ruta = join(base, archivo);
  return ruta.startsWith(base) ? ruta : null;
}

createServer(async (req, res) => {
  try {
    const ruta = resolver(new URL(req.url, "http://localhost").pathname);
    if (!ruta) throw new Error("fuera de la raiz");
    const cuerpo = await readFile(ruta);
    res.writeHead(200, { "Content-Type": tipos[extname(ruta)] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(cuerpo);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("No encontrado");
  }
}).listen(puerto, () => {
  console.log(`Calculadora WoW Forever en http://localhost:${puerto}`);
});
