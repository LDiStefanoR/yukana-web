"use strict";
/**
 * Dónde vive data/contenido.json.
 *  - Local (npm run dev): el archivo del disco.
 *  - Producción (Vercel): el repositorio de GitHub. Guardar = un commit en la rama de producción,
 *    y Vercel vuelve a desplegar solo. Así GitHub, Vercel y tu copia local siempre comparten
 *    el mismo contenido (en local basta con `git pull`).
 */
const fs = require("fs");
const path = require("path");

const ARCHIVO = path.join(__dirname, "..", "data", "contenido.json");
const RUTA_REPO = "data/contenido.json";

const usaGithub = () => process.env.YK_STORE === "github" || (!!process.env.VERCEL && !!process.env.GITHUB_TOKEN);
const modo = () => (usaGithub() ? "github" : "local");

const repo = () => process.env.GITHUB_REPO || "LDiStefanoR/yukana-web";
const rama = () => process.env.GITHUB_BRANCH || "main";

async function gh(url, opciones = {}) {
  const r = await fetch(`https://api.github.com/repos/${repo()}/contents/${RUTA_REPO}${url}`, {
    ...opciones,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "yukana-web",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(opciones.headers || {}),
    },
  });
  const texto = await r.text();
  let cuerpo = null;
  try {
    cuerpo = texto ? JSON.parse(texto) : null;
  } catch {
    /* sin cuerpo JSON */
  }
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(cuerpo && cuerpo.message) || "error"}`);
  return cuerpo;
}

async function leer() {
  if (!usaGithub()) {
    if (process.env.VERCEL) throw new Error("Falta GITHUB_TOKEN en Vercel");
    return { contenido: JSON.parse(fs.readFileSync(ARCHIVO, "utf8")), sha: null };
  }
  const f = await gh(`?ref=${encodeURIComponent(rama())}`);
  const texto = Buffer.from(f.content, "base64").toString("utf8");
  return { contenido: JSON.parse(texto), sha: f.sha };
}

async function guardar(contenido, mensaje) {
  const texto = JSON.stringify(contenido, null, 2) + "\n";
  if (!usaGithub()) {
    if (process.env.VERCEL) throw new Error("Falta GITHUB_TOKEN en Vercel");
    const tmp = ARCHIVO + ".tmp";
    fs.writeFileSync(tmp, texto);
    fs.renameSync(tmp, ARCHIVO);
    return { modo: "local" };
  }
  // El sha actual se pide justo antes de escribir: si alguien guardó entre medias, no se pisa por error de versión.
  const actual = await gh(`?ref=${encodeURIComponent(rama())}`);
  await gh("", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: mensaje || "Panel: actualiza el contenido de la web",
      content: Buffer.from(texto, "utf8").toString("base64"),
      sha: actual.sha,
      branch: rama(),
    }),
  });
  return { modo: "github" };
}

module.exports = { leer, guardar, modo, ARCHIVO };
