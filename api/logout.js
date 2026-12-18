"use strict";
const auth = require("../lib/auth");
const { json } = require("../lib/http");

module.exports = function logout(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Método no permitido" });
  if (!auth.mismoOrigen(req)) return json(res, 403, { error: "Origen no permitido" });
  return json(res, 200, { ok: true }, { "Set-Cookie": auth.cookie(req, "", 0) });
};
