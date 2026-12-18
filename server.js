"use strict";
/**
 * Servidor local: la misma web y el mismo panel que en Vercel.
 *   npm run dev   →   http://localhost:3000   (panel: /yk-panel)
 * La página se pinta en cada petición con data/contenido.json, así que lo que guardas en el panel se ve al recargar.
 */
const fs = require("fs");
const http = require("http");
const path = require("path");

// .env.local / .env (sin dependencias)
for (const f of [".env.local", ".env"]) {
  const p = path.join(__dirname, f);
  if (!fs.existsSync(p)) continue;
  for (const linea of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(linea);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const { renderIndex } = require("./lib/render");

const SITE = path.join(__dirname, "site");
const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};
const API = { login: "login", logout: "logout", sesion: "sesion", contenido: "contenido" };

function enviar(res, codigo, tipo, cuerpo) {
  res.writeHead(codigo, { "Content-Type": tipo, "Cache-Control": "no-store" });
  res.end(cuerpo);
}

const servidor = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    let ruta = decodeURIComponent(url.pathname);

    if (ruta.startsWith("/api/")) {
      const nombre = API[ruta.slice(5).replace(/\/$/, "")];
      if (!nombre) return enviar(res, 404, TIPOS[".json"], '{"error":"No existe"}');
      return await require(`./api/${nombre}.js`)(req, res);
    }

    if (ruta === "/" || ruta === "/index.html") {
      const contenido = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "contenido.json"), "utf8"));
      const plantilla = fs.readFileSync(path.join(SITE, "index.template.html"), "utf8");
      return enviar(res, 200, TIPOS[".html"], renderIndex(plantilla, contenido));
    }
    if (ruta === "/yk-panel" || ruta === "/yk-panel/") ruta = "/yk-panel/index.html";

    const archivo = path.normalize(path.join(SITE, ruta));
    if (!archivo.startsWith(SITE + path.sep) || path.basename(archivo) === "index.template.html") return enviar(res, 404, TIPOS[".txt"], "No encontrado");
    if (!fs.existsSync(archivo) || !fs.statSync(archivo).isFile()) return enviar(res, 404, TIPOS[".txt"], "No encontrado");
    return enviar(res, 200, TIPOS[path.extname(archivo).toLowerCase()] || "application/octet-stream", fs.readFileSync(archivo));
  } catch (e) {
    console.error(e);
    enviar(res, 500, TIPOS[".txt"], "Error del servidor");
  }
});

const PUERTO = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
servidor.listen(PUERTO, HOST, () => {
  console.log(`Yukana · http://localhost:${PUERTO}   panel: http://localhost:${PUERTO}/yk-panel`);
});
