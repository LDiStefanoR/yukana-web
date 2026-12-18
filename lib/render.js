"use strict";
/**
 * Pinta site/index.template.html con los datos de data/contenido.json.
 * Se usa igual en local (server.js, en cada petición) y en el build de Vercel (scripts/build.js).
 * Todo texto del panel se escapa: nunca se convierte en HTML (solo **negrita**, ya escapada).
 */

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ESC[c]);
/** «**texto**» → <b>texto</b>, sobre texto ya escapado. */
const negrita = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
const euros = (c) => (c / 100).toFixed(2).replace(".", ",") + " €";

const DIAS_JS = [
  ["lun", 1, "Lunes", "Monday"],
  ["mar", 2, "Martes", "Tuesday"],
  ["mie", 3, "Miércoles", "Wednesday"],
  ["jue", 4, "Jueves", "Thursday"],
  ["vie", 5, "Viernes", "Friday"],
  ["sab", 6, "Sábado", "Saturday"],
  ["dom", 0, "Domingo", "Sunday"],
];

function hoyMadrid() {
  const p = {};
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date())
    .forEach((x) => (p[x.type] = x.value));
  return `${p.year}-${p.month}-${p.day}`;
}

const sinCero = (h) => String(h).replace(/^0(\d)/, "$1");
const textoTramos = (t) => (t && t.length ? t.map((x) => `${sinCero(x[0])} – ${sinCero(x[1])}`).join(" y ") : "Cerrado");

function waNumero(c) {
  const d = String((c.contacto && (c.contacto.whatsapp || c.contacto.telefono)) || "").replace(/\D/g, "");
  if (d.length === 9) return "34" + d;
  return d.length >= 9 ? d : "34682938845";
}

function fechaTexto(iso) {
  const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const p = iso.split("-");
  return `${Number(p[2])} de ${meses[Number(p[1]) - 1]}`;
}

// ── Bloques ─────────────────────────────────────────────────────────────────

function precioTexto(p) {
  if (p.estado === "proximamente") return "Próximamente";
  if (p.estado === "agotado") return "Agotado";
  if (p.precio_cent === null || p.precio_cent === undefined) return "Consultar";
  return euros(p.precio_cent);
}

function pintarProducto(p, cat) {
  const sinPrecio = p.precio_cent === null || p.precio_cent === undefined;
  const bloqueado = p.estado !== "disponible" || sinPrecio;
  const nombrePedido = (cat.prefijo_pedido ? cat.prefijo_pedido.trim() + " " : "") + p.nombre + (p.detalle ? ` (${p.detalle})` : "");
  const clases = ["plato"];
  if (p.destacado) clases.push("plato--destacado");
  if (bloqueado) clases.push("plato--agotado");
  const attrs = [`data-id="${esc(p.id)}"`, `data-nombre="${esc(nombrePedido)}"`];
  if (!sinPrecio) attrs.push(`data-precio="${p.precio_cent / 100}"`);
  if (cat.usa_preguntas && cat.usa_preguntas.length) attrs.push(`data-preguntas="${esc(cat.usa_preguntas.join(","))}" data-seccion="${esc(cat.nombre)}"`);
  const badges = [];
  const boton = bloqueado
    ? `<button class="mas" type="button" disabled aria-disabled="true" aria-label="${esc(p.nombre)} no disponible">+</button>`
    : `<button class="mas" type="button" aria-label="Añadir ${esc(p.nombre)}">+</button>`;
  return `
            <li class="${clases.join(" ")}" ${attrs.join(" ")}>
              <div><h4>${esc(p.nombre)}${p.detalle ? ` <small>${esc(p.detalle)}</small>` : ""}${badges.length ? " " + badges.join(" ") : ""}</h4>${p.descripcion ? `<p>${esc(p.descripcion)}</p>` : ""}</div>
              <span class="precio">${esc(precioTexto(p))}</span>${boton}
            </li>`;
}

function pintarCategoria(cat, wa) {
  const n = cat.productos.length;
  const extra = cat.tarjeta_extra
    ? `
            <li class="plato plato--crea">
              <div><h4>${esc(cat.tarjeta_extra.titulo)}</h4><p>${esc(cat.tarjeta_extra.texto)}</p></div>
              <a class="boton boton--linea boton--chico" href="https://wa.me/${wa}" data-wa="${esc(cat.tarjeta_extra.mensaje)}">${esc(cat.tarjeta_extra.boton)}</a>
            </li>`
    : "";
  return `
        <div class="grupo" id="c-${esc(cat.id)}">
          <h3 class="grupo__titulo grupo__titulo--${esc(cat.color)}">${esc(cat.nombre)}</h3>${cat.nota ? `\n          <p class="grupo__nota">${negrita(cat.nota)}</p>` : ""}
          <ul class="platos${n === 4 && !cat.tarjeta_extra ? " platos--4" : ""}">${cat.productos.map((p) => pintarProducto(p, cat)).join("")}${extra}
          </ul>
        </div>
`;
}

function pintarPromo(p) {
  const attrs = [`data-promo-id="${esc(p.id)}"`];
  if (p.desde) attrs.push(`data-desde="${esc(p.desde)}"`);
  if (p.hasta) attrs.push(`data-hasta="${esc(p.hasta)}"`);
  const enlace = p.enlace
    ? `\n        <p><a class="boton boton--degradado" href="${esc(p.enlace)}" rel="noopener" target="_blank">${esc(p.enlace_texto || "Ver más")}</a></p>`
    : "";
  return `
      <article class="promo__cartel" ${attrs.join(" ")} aria-labelledby="promo-${esc(p.id)}">${p.dias_texto ? `\n        <p class="promo__dias">${esc(p.dias_texto)}</p>` : ""}
        <h2 id="promo-${esc(p.id)}">${esc(p.titulo)}</h2>${p.texto ? `\n        <p class="promo__texto">${negrita(p.texto)}</p>` : ""}${p.destacado ? `\n        <p class="promo__gratis">${esc(p.destacado)}</p>` : ""}${p.dias.length && p.hora_desde ? `\n        <p class="promo__cuando" data-promo>Mira cuándo toca</p>` : ""}${enlace}
      </article>`;
}

function horarioFilas(h) {
  // Agrupa días consecutivos con el mismo horario («Martes a jueves»); lo cerrado va al final.
  const grupos = [];
  for (const [k, n, nombre] of DIAS_JS) {
    const txt = textoTramos(h.semana[k]);
    const ult = grupos[grupos.length - 1];
    if (ult && ult.txt === txt) {
      ult.dias.push(n);
      ult.nombres.push(nombre);
    } else grupos.push({ txt, dias: [n], nombres: [nombre] });
  }
  grupos.sort((a, b) => (a.txt === "Cerrado") - (b.txt === "Cerrado"));
  return grupos
    .map((g) => {
      const etiqueta =
        g.nombres.length === 1 ? g.nombres[0] : g.nombres.length === 2 ? `${g.nombres[0]} y ${g.nombres[1].toLowerCase()}` : `${g.nombres[0]} a ${g.nombres[g.nombres.length - 1].toLowerCase()}`;
      return `\n          <div data-dias="${g.dias.join(",")}"><dt>${esc(etiqueta)}</dt><dd>${esc(g.txt)}</dd></div>`;
    })
    .join("");
}

function especiales(h, hoy) {
  const lista = (h.excepciones || []).filter((e) => e.hasta >= hoy);
  const items = lista.map((e) => {
    const cuando = e.desde === e.hasta ? fechaTexto(e.desde) : `Del ${fechaTexto(e.desde)} al ${fechaTexto(e.hasta)}`;
    return `\n          <li class="c-especial" data-hasta="${esc(e.hasta)}"><strong>${esc(cuando.charAt(0).toUpperCase() + cuando.slice(1))}: </strong>${e.cerrado ? "cerrado" : esc(textoTramos(e.tramos))}${e.motivo ? `<span class="c-especial__motivo"> · ${esc(e.motivo)}</span>` : ""}</li>`;
  });
  if (h.nota) items.push(`\n          <li class="c-especial c-especial--nota">${esc(h.nota)}</li>`);
  return items.join("");
}

function jsonLd(c) {
  const k = c.contacto;
  const tel = String(k.telefono || k.whatsapp || "").replace(/\D/g, "");
  const spec = [];
  for (const [key, , , en] of DIAS_JS) for (const t of c.horario.semana[key] || []) spec.push({ "@type": "OpeningHoursSpecification", dayOfWeek: en, opens: t[0], closes: t[1] });
  const ld = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: "Yukana Burger",
    description: "Hamburguesería gourmet: smash burgers, hamburguesas gourmet, camperos tradicionales y papas asás.",
    servesCuisine: ["Hamburguesas", "Street food"],
    priceRange: "€",
    telephone: tel ? "+" + (tel.length === 9 ? "34" : "") + tel : undefined,
    url: "https://yukana.es/",
    sameAs: [k.instagram, k.facebook, k.tiktok].filter(Boolean),
    address: {
      "@type": "PostalAddress",
      streetAddress: k.direccion,
      addressLocality: "La Cala del Moral",
      addressRegion: k.provincia,
      postalCode: k.cp,
      addressCountry: "ES",
    },
    openingHoursSpecification: spec,
    hasMenu: "https://yukana.es/#carta",
  };
  return `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`;
}

// ── Página completa ─────────────────────────────────────────────────────────

function renderIndex(plantilla, c) {
  const hoy = hoyMadrid();
  const wa = waNumero(c);
  const k = c.contacto;
  const visibles = c.catalogo.categorias.filter((x) => x.visible && x.productos.length);
  const promos = c.promociones.filter((p) => p.activa && (!p.hasta || p.hasta >= hoy));
  const banner = promos.find((p) => p.banner);
  const iberica = c.catalogo.categorias.flatMap((x) => x.productos).find((p) => p.id === "iberica");
  const redes = [
    [k.instagram, "Instagram"],
    [k.facebook, "Facebook"],
    [k.tiktok, "TikTok"],
  ]
    .filter(([u]) => u)
    .map(([u, n]) => `<a href="${esc(u)}" rel="noopener">${n}</a>`)
    .join("");

  const usadas = new Set(visibles.flatMap((x) => x.usa_preguntas || []));
  const preguntas = {};
  for (const g of c.preguntas || []) if (usadas.has(g.id)) preguntas[g.id] = { pregunta: g.pregunta, tipo: g.tipo, vacio_texto: g.vacio_texto, items: g.items };

  const datos = {
    wa,
    preguntas,
    horario: { semana: c.horario.semana, excepciones: c.horario.excepciones },
    promos: promos.map((p) => ({ id: p.id, dias: p.dias, hora_desde: p.hora_desde, hora_hasta: p.hora_hasta, desde: p.desde, hasta: p.hasta })),
  };

  const bloques = {
    "<!--@JSONLD-->": jsonLd(c),
    "<!--@BANNER-->": banner
      ? `<div class="c-banner" data-banner${banner.desde ? ` data-desde="${esc(banner.desde)}"` : ""}${banner.hasta ? ` data-hasta="${esc(banner.hasta)}"` : ""}><p class="c-banner__texto"><strong class="c-banner__titulo">${esc(banner.titulo)}</strong>${banner.texto ? ` <span class="c-banner__detalle">${esc(banner.texto.replace(/\*\*/g, "").replace(/\s+/g, " "))}</span>` : ""}</p>${banner.enlace ? `<a class="c-banner__boton" href="${esc(banner.enlace)}" rel="noopener" target="_blank">${esc(banner.enlace_texto || "Ver más")}</a>` : ""}</div>`
      : "",
    "<!--@NAV_PROMO-->": promos.length ? '<a href="#promo" data-nav-promo>Promo</a>' : "",
    "<!--@PROMOS-->": promos.length
      ? `<section class="promo envoltura" id="promo" aria-label="Promociones">${promos.map(pintarPromo).join("")}\n    </section>`
      : "",
    "<!--@PESTANAS-->": visibles.map((x) => `<a href="#c-${esc(x.id)}">${esc(x.corto)}</a>`).join("\n          "),
    "<!--@CARTA-->": visibles.map((x) => pintarCategoria(x, wa)).join(""),
    "<!--@NOTA_CARTA-->": c.catalogo.nota ? `<p class="grupo__nota c-nota">${esc(c.catalogo.nota)}</p>` : "",
    "<!--@HORARIO-->": horarioFilas(c.horario),
    "<!--@ESPECIALES-->": especiales(c.horario, hoy),
    "<!--@REDES-->": redes,
    "<!--@DATOS-->": `<script id="yk-datos" type="application/json">${JSON.stringify(datos).replace(/</g, "\\u003c")}</script>`,
  };
  const textos = {
    "{{wa}}": wa,
    "{{whatsapp_txt}}": esc(k.whatsapp || k.telefono),
    "{{direccion}}": esc(k.direccion),
    "{{localidad_linea}}": esc([k.localidad, k.provincia].filter(Boolean).join(" · ")),
    "{{estado_inicial}}": esc([k.direccion, "La Cala del Moral"].filter(Boolean).join(" · ")),
    "{{mapa}}": esc(k.mapa || "https://www.google.com/maps/search/?api=1&query=Yukana+Burger+La+Cala+del+Moral"),
    "{{precio_iberica}}": iberica && iberica.precio_cent != null ? euros(iberica.precio_cent) : "",
    "{{nota_iva}}": c.catalogo.iva_incluido ? "Precios con IVA incluido." : "Precios sin IVA.",
  };

  let html = plantilla;
  // Primero los textos de la plantilla, después los bloques (que llevan texto del panel).
  for (const [marca, valor] of Object.entries(textos)) html = html.split(marca).join(valor);
  for (const [marca, valor] of Object.entries(bloques)) html = html.split(marca).join(valor);
  return html;
}

module.exports = { renderIndex, hoyMadrid, esc };
