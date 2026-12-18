"use strict";
/** Build para Vercel: copia site/ a dist/ y genera dist/index.html con el contenido actual. */
const fs = require("fs");
const path = require("path");
const { renderIndex } = require("../lib/render");

const raiz = path.join(__dirname, "..");
const origen = path.join(raiz, "site");
const destino = path.join(raiz, "dist");

fs.rmSync(destino, { recursive: true, force: true });
fs.cpSync(origen, destino, { recursive: true });
fs.rmSync(path.join(destino, "index.template.html"));

const contenido = JSON.parse(fs.readFileSync(path.join(raiz, "data", "contenido.json"), "utf8"));
const plantilla = fs.readFileSync(path.join(origen, "index.template.html"), "utf8");
fs.writeFileSync(path.join(destino, "index.html"), renderIndex(plantilla, contenido));

const n = contenido.catalogo.categorias.reduce((s, c) => s + c.productos.length, 0);
console.log(`dist/ listo · versión ${contenido.version} · ${contenido.catalogo.categorias.length} secciones, ${n} productos, ${contenido.promociones.length} promociones`);
