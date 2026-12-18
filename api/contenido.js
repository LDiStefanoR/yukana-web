"use strict";
const auth = require("../lib/auth");
const store = require("../lib/store");
const { normalizar } = require("../lib/content");
const { json, leerJson } = require("../lib/http");

module.exports = async function contenido(req, res) {
  if (!auth.autenticado(req)) return json(res, 401, { error: "Sesión caducada. Vuelve a entrar." });
  try {
    if (req.method === "GET") {
      const { contenido } = await store.leer();
      return json(res, 200, { contenido, modo: store.modo() });
    }
    if (req.method === "PUT") {
      if (!auth.mismoOrigen(req)) return json(res, 403, { error: "Origen no permitido" });
      const cuerpo = await leerJson(req);
      const { contenido: anterior } = await store.leer();
      const limpio = normalizar(cuerpo.contenido, anterior);
      const r = await store.guardar(limpio, "Panel: actualiza carta, promociones y datos");
      return json(res, 200, { ok: true, modo: r.modo, contenido: limpio });
    }
    return json(res, 405, { error: "Método no permitido" });
  } catch (e) {
    console.error("[api/contenido]", e);
    return json(res, 500, { error: e.message || "Error al guardar" });
  }
};
