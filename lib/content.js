"use strict";
/**
 * Validación y limpieza de data/contenido.json.
 * Todo lo que llega del panel pasa por aquí antes de guardarse: tipos, longitudes,
 * ids únicos, precios en céntimos, horas HH:MM, URLs solo https.
 */

const COLORES = ["rosa", "turquesa", "naranja"];
const DIAS = ["lun", "mar", "mie", "jue", "vie", "sab", "dom"];

const str = (v, max = 400) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
const bool = (v) => v === true;

function slug(t) {
  return String(t || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function unico(id, usados, base) {
  let limpio = slug(id) || base;
  let n = 2;
  const raiz = limpio;
  while (usados.has(limpio)) limpio = `${raiz}-${n++}`;
  usados.add(limpio);
  return limpio;
}

function cent(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= 1000000 ? n : null;
}

function hhmm(v) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || "").trim());
  if (!m) return "";
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return "";
  return `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
}

function fecha(v) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "";
}

function https(v) {
  const s = str(v, 300);
  return /^https:\/\//i.test(s) ? s : "";
}

function lista(v, max) {
  return Array.isArray(v) ? v.slice(0, max) : [];
}

const ESTADOS = ["disponible", "agotado", "proximamente"];

function producto(p, usados) {
  const nombre = str(p && p.nombre, 90);
  if (!nombre) return null;
  // Compatibilidad con datos antiguos (agotado + etiqueta «Próximamente»)
  let estado = ESTADOS.includes(p.estado) ? p.estado : p.agotado ? (/pr[oó]xim/i.test(p.etiqueta || "") ? "proximamente" : "agotado") : "disponible";
  return {
    id: unico(p.id || nombre, usados, "producto"),
    nombre,
    detalle: str(p.detalle, 40),
    descripcion: str(p.descripcion, 300),
    precio_cent: cent(p.precio_cent),
    estado,
    destacado: bool(p.destacado),
  };
}

function pregunta(g, usados) {
  const texto = str(g && g.pregunta, 80);
  const items = lista(g && g.items, 30)
    .map((it) => {
      const nombre = str(it && it.nombre, 60);
      return nombre ? { nombre, extra_cent: cent(it.extra_cent) || 0 } : null;
    })
    .filter(Boolean);
  if (!texto || !items.length) return null;
  return {
    id: unico(g.id || texto, usados, "pregunta"),
    pregunta: texto,
    tipo: g.tipo === "varias" ? "varias" : "una",
    vacio_texto: g.tipo === "varias" ? "" : str(g.vacio_texto, 30),
    items,
  };
}

function categoria(c, usadosCat, usadosProd, i) {
  const nombre = str(c && c.nombre, 80);
  if (!nombre) return null;
  const extra = c.tarjeta_extra && typeof c.tarjeta_extra === "object" ? c.tarjeta_extra : null;
  return {
    id: unico(c.id || nombre, usadosCat, "seccion"),
    nombre,
    corto: str(c.corto, 24) || nombre.slice(0, 24),
    color: COLORES.includes(c.color) ? c.color : COLORES[i % COLORES.length],
    nota: str(c.nota, 400),
    usa_preguntas: lista(c.usa_preguntas, 10).map((x) => String(x)),
    prefijo_pedido: str(c.prefijo_pedido, 30),
    visible: c.visible !== false,
    tarjeta_extra:
      extra && str(extra.titulo, 60)
        ? {
            titulo: str(extra.titulo, 60),
            texto: str(extra.texto, 200),
            boton: str(extra.boton, 24) || "Proponer",
            mensaje: str(extra.mensaje, 200),
          }
        : null,
    productos: lista(c.productos, 80)
      .map((p) => producto(p || {}, usadosProd))
      .filter(Boolean),
  };
}

function promocion(p, usados) {
  const titulo = str(p && p.titulo, 80);
  if (!titulo) return null;
  const dias = [...new Set(lista(p.dias, 7).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
  const desde = hhmm(p.hora_desde);
  const hasta = hhmm(p.hora_hasta);
  return {
    id: unico(p.id || titulo, usados, "promo"),
    activa: p.activa !== false,
    banner: bool(p.banner),
    titulo,
    dias_texto: str(p.dias_texto, 120),
    texto: str(p.texto, 400),
    destacado: str(p.destacado, 30),
    dias,
    hora_desde: desde && hasta ? desde : "",
    hora_hasta: desde && hasta ? hasta : "",
    desde: fecha(p.desde),
    hasta: fecha(p.hasta),
    enlace: https(p.enlace),
    enlace_texto: str(p.enlace_texto, 30),
  };
}

function tramos(v) {
  return lista(v, 3)
    .map((t) => (Array.isArray(t) ? [hhmm(t[0]), hhmm(t[1])] : null))
    .filter((t) => t && t[0] && t[1]);
}

function horario(h) {
  h = h && typeof h === "object" ? h : {};
  const semana = {};
  for (const d of DIAS) semana[d] = tramos((h.semana || {})[d]);
  const excepciones = lista(h.excepciones, 40)
    .map((e) => {
      if (!e || !fecha(e.desde)) return null;
      const desde = fecha(e.desde);
      let hasta = fecha(e.hasta) || desde;
      if (hasta < desde) hasta = desde;
      const cerrado = e.cerrado !== false;
      return { desde, hasta, cerrado, tramos: cerrado ? [] : tramos(e.tramos), motivo: str(e.motivo, 80) };
    })
    .filter(Boolean);
  return { semana, excepciones, nota: str(h.nota, 200) };
}

function contacto(k) {
  k = k && typeof k === "object" ? k : {};
  return {
    telefono: str(k.telefono, 30),
    whatsapp: str(k.whatsapp, 30),
    email: str(k.email, 100),
    direccion: str(k.direccion, 100),
    cp: str(k.cp, 10),
    localidad: str(k.localidad, 80),
    provincia: str(k.provincia, 60),
    mapa: https(k.mapa),
    instagram: https(k.instagram),
    facebook: https(k.facebook),
    tiktok: https(k.tiktok),
  };
}

function normalizar(entrada, anterior) {
  if (!entrada || typeof entrada !== "object") throw new Error("Contenido no válido");
  const cat = entrada.catalogo && typeof entrada.catalogo === "object" ? entrada.catalogo : {};
  const usadosCat = new Set();
  const usadosProd = new Set();
  const usadosPromo = new Set();
  const categorias = lista(cat.categorias, 30)
    .map((c, i) => categoria(c || {}, usadosCat, usadosProd, i))
    .filter(Boolean);
  const usadosPreg = new Set();
  const preguntas = lista(entrada.preguntas, 30)
    .map((g) => pregunta(g || {}, usadosPreg))
    .filter(Boolean);
  // Cada sección solo puede usar preguntas que existan
  for (const c of categorias) c.usa_preguntas = [...new Set(c.usa_preguntas.filter((id) => usadosPreg.has(id)))];
  const promociones = lista(entrada.promociones, 20)
    .map((p) => promocion(p || {}, usadosPromo))
    .filter(Boolean);
  return {
    version: ((anterior && Number(anterior.version)) || 0) + 1,
    actualizado: new Date().toISOString(),
    promociones,
    preguntas,
    catalogo: {
      iva_incluido: cat.iva_incluido !== false,
      nota: str(cat.nota, 300),
      categorias,
    },
    horario: horario(entrada.horario),
    contacto: contacto(entrada.contacto),
  };
}

module.exports = { normalizar, slug, DIAS };
