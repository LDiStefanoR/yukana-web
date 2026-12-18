"use strict";
const crypto = require("crypto");

const COOKIE = "yk_admin";
const DURACION = 12 * 60 * 60; // segundos

const configurado = () => !!process.env.ADMIN_PASSWORD && String(process.env.ADMIN_SECRET || "").length >= 16;

const firmar = (texto) => crypto.createHmac("sha256", String(process.env.ADMIN_SECRET)).update(texto).digest("base64url");

function igual(a, b) {
  const x = crypto.createHash("sha256").update(String(a)).digest();
  const y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

// La contraseña cambiada desde el panel se guarda en data/acceso.json como scrypt con sal y con
// ADMIN_SECRET como «pimienta»: aunque el repositorio sea público, sin ese secreto no se puede atacar.
// Si el archivo no existe o se cifró con otro ADMIN_SECRET, vale ADMIN_PASSWORD.
const ACCESO = "acceso.json";
const huella = () => firmar("yk-acceso").slice(0, 16);
const derivar = (pw, sal) => crypto.scryptSync(String(pw), sal + String(process.env.ADMIN_SECRET), 32).toString("base64url");

async function accesoGuardado() {
  const a = await require("./store").leerJson(ACCESO);
  return a && a.huella === huella() && a.sal && a.hash ? a : null;
}

async function passwordOk(pw) {
  if (!configurado() || typeof pw !== "string" || !pw) return false;
  const a = await accesoGuardado();
  return a ? igual(derivar(pw, a.sal), a.hash) : igual(pw, process.env.ADMIN_PASSWORD);
}

async function cambiarPassword(nueva) {
  const sal = crypto.randomBytes(16).toString("base64url");
  await require("./store").guardarJson(
    ACCESO,
    { aviso: "Contraseña del panel cifrada (scrypt + ADMIN_SECRET). Borra este archivo para volver a ADMIN_PASSWORD.", huella: huella(), sal, hash: derivar(nueva, sal), actualizado: new Date().toISOString() },
    "Panel: cambia la contraseña"
  );
}

function crearToken() {
  const exp = String(Math.floor(Date.now() / 1000) + DURACION);
  return `${exp}.${firmar(exp)}`;
}

function tokenValido(token) {
  if (!configurado() || typeof token !== "string") return false;
  const [exp, firma] = token.split(".");
  if (!exp || !firma || !/^\d+$/.test(exp)) return false;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return false;
  return igual(firma, firmar(exp));
}

function leerCookie(req, nombre) {
  const cab = String(req.headers.cookie || "");
  for (const trozo of cab.split(";")) {
    const i = trozo.indexOf("=");
    if (i > 0 && trozo.slice(0, i).trim() === nombre) return decodeURIComponent(trozo.slice(i + 1).trim());
  }
  return "";
}

const autenticado = (req) => tokenValido(leerCookie(req, COOKIE));

function cookie(req, token, maxAge) {
  const https = req.headers["x-forwarded-proto"] === "https" || !!process.env.VERCEL;
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${https ? "; Secure" : ""}`;
}

/** Cierra la puerta a peticiones de otros orígenes (CSRF). */
function mismoOrigen(req) {
  const origen = req.headers.origin;
  if (!origen) return true;
  try {
    return new URL(origen).host === req.headers.host;
  } catch {
    return false;
  }
}

module.exports = { configurado, passwordOk, cambiarPassword, crearToken, autenticado, cookie, mismoOrigen, DURACION };
