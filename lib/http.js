"use strict";

function json(res, codigo, cuerpo, extra) {
  res.statusCode = codigo;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (extra) for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
  res.end(JSON.stringify(cuerpo));
}

/** Cuerpo JSON: en Vercel ya viene en req.body; en local se lee del stream. */
async function leerJson(req, limite = 1024 * 1024) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  let texto = "";
  if (typeof req.body === "string") texto = req.body;
  else {
    const trozos = [];
    let total = 0;
    for await (const t of req) {
      total += t.length;
      if (total > limite) throw new Error("Cuerpo demasiado grande");
      trozos.push(t);
    }
    texto = Buffer.concat(trozos).toString("utf8");
  }
  try {
    return texto ? JSON.parse(texto) : {};
  } catch {
    throw new Error("JSON no válido");
  }
}

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = { json, leerJson, pausa };
