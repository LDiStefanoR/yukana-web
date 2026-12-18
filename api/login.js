"use strict";
const auth = require("../lib/auth");
const { json, leerJson, pausa } = require("../lib/http");

module.exports = async function login(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Método no permitido" });
  if (!auth.mismoOrigen(req)) return json(res, 403, { error: "Origen no permitido" });
  if (!auth.configurado()) return json(res, 503, { error: "El acceso no está configurado (falta ADMIN_PASSWORD o ADMIN_SECRET)." });
  let cuerpo;
  try {
    cuerpo = await leerJson(req, 4096);
  } catch (e) {
    return json(res, 400, { error: e.message });
  }
  if (!auth.passwordOk(cuerpo.password)) {
    await pausa(800); // frena los intentos a lo bruto
    return json(res, 401, { error: "Contraseña incorrecta" });
  }
  return json(res, 200, { ok: true }, { "Set-Cookie": auth.cookie(req, auth.crearToken(), auth.DURACION) });
};
