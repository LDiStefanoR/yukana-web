"use strict";
const auth = require("../lib/auth");
const { json, leerJson, pausa } = require("../lib/http");

module.exports = async function clave(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Método no permitido" });
  if (!auth.autenticado(req)) return json(res, 401, { error: "Sesión caducada. Vuelve a entrar." });
  if (!auth.mismoOrigen(req)) return json(res, 403, { error: "Origen no permitido" });
  try {
    const { actual, nueva } = await leerJson(req, 4096);
    if (typeof nueva !== "string" || nueva.length < 8 || nueva.length > 100) return json(res, 400, { error: "La contraseña nueva debe tener entre 8 y 100 caracteres." });
    if (!(await auth.passwordOk(actual))) {
      await pausa(800);
      return json(res, 403, { error: "La contraseña actual no es correcta." });
    }
    await auth.cambiarPassword(nueva);
    return json(res, 200, { ok: true });
  } catch (e) {
    console.error("[api/clave]", e);
    return json(res, 500, { error: e.message || "No se pudo cambiar la contraseña" });
  }
};
