"use strict";
const auth = require("../lib/auth");
const store = require("../lib/store");
const { json } = require("../lib/http");

module.exports = function sesion(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Método no permitido" });
  return json(res, 200, { autenticado: auth.autenticado(req), configurado: auth.configurado(), modo: store.modo() });
};
