/* Panel de administración de Yukana Burger.
   Edita carta (secciones y productos), promociones, horario y datos de contacto.
   Todo se guarda en data/contenido.json (en local, en disco; en producción, como commit en GitHub). */
(() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const h = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const DIAS = [["lun", "Lunes"], ["mar", "Martes"], ["mie", "Miércoles"], ["jue", "Jueves"], ["vie", "Viernes"], ["sab", "Sábado"], ["dom", "Domingo"]];
  const DIAS_CORTOS = [[1, "L"], [2, "M"], [3, "X"], [4, "J"], [5, "V"], [6, "S"], [0, "D"]];
  const COLORES = [["rosa", "Rosa"], ["turquesa", "Turquesa"], ["naranja", "Naranja"]];
  const OPCIONES = [["", "Ninguna"], ["gourmet", "Hamburguesa gourmet (carne y acompañamiento)"], ["smash", "Smash (extras)"]];

  const S = { c: null, modo: "local", tab: "carta", openCat: 0, openPromo: -1, dirty: false, guardando: false };
  const app = $("#app");

  // ── Utilidades ──────────────────────────────────────────────────────────────
  async function api(url, opciones = {}) {
    const r = await fetch(url, { credentials: "same-origin", headers: { "Content-Type": "application/json" }, ...opciones });
    let cuerpo = {};
    try { cuerpo = await r.json(); } catch (e) { /* sin cuerpo */ }
    if (!r.ok) { const e = new Error(cuerpo.error || `Error ${r.status}`); e.status = r.status; throw e; }
    return cuerpo;
  }
  function avisar(texto, mal) {
    const a = $("#aviso");
    a.textContent = texto; a.classList.toggle("mal", !!mal); a.classList.add("visible");
    clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove("visible"), mal ? 6000 : 4500);
  }
  const ruta = (p) => String(p).split(".").map((k) => (/^\d+$/.test(k) ? Number(k) : k));
  function get(obj, p) { return ruta(p).reduce((o, k) => (o == null ? o : o[k]), obj); }
  function set(obj, p, v) {
    const r = ruta(p); const ult = r.pop();
    const dest = r.reduce((o, k) => o[k], obj);
    dest[ult] = v;
  }
  const eur = (c) => (c === null || c === undefined || c === "" ? "" : (c / 100).toFixed(2).replace(".", ","));
  function aCent(t) {
    const s = String(t).replace(/\s|€/g, "").replace(",", ".");
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
  }
  const mover = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
  const marcar = () => { S.dirty = true; barraGuardar(); };

  // ── Campos enlazados al estado ──────────────────────────────────────────────
  // kind: text (por defecto) · bool · euro · dia
  function campo(etiqueta, p, o = {}) {
    const v = get(S.c, p);
    const tipo = o.tipo || "text";
    const comun = `data-p="${h(p)}" data-k="${o.k || "text"}"${o.bind ? ` data-bindp="1"` : ""}`;
    let ctrl;
    if (tipo === "textarea") ctrl = `<textarea ${comun} rows="${o.filas || 2}" maxlength="${o.max || 400}" placeholder="${h(o.ph || "")}">${h(v)}</textarea>`;
    else if (tipo === "select") ctrl = `<select ${comun}>${o.opciones.map(([val, txt]) => `<option value="${h(val)}"${val === v ? " selected" : ""}>${h(txt)}</option>`).join("")}</select>`;
    else ctrl = `<input ${comun} type="${tipo}" value="${h(o.k === "euro" ? eur(v) : v)}" maxlength="${o.max || 120}" placeholder="${h(o.ph || "")}"${o.k === "euro" ? ' inputmode="decimal"' : ""} />`;
    return `<label class="campo${o.clase ? " " + o.clase : ""}"><span>${h(etiqueta)}</span>${ctrl}</label>`;
  }
  const check = (etiqueta, p) => `<label><input type="checkbox" data-p="${h(p)}" data-k="bool"${get(S.c, p) ? " checked" : ""} /> ${h(etiqueta)}</label>`;

  function alCambiar(e) {
    const el = e.target.closest("[data-p]");
    if (!el) return;
    const k = el.dataset.k || "text";
    if (e.type === "input" && k !== "text" && k !== "euro") return;
    if (e.type === "change" && k === "text" && el.tagName !== "SELECT") return; // los de texto ya se guardaron al teclear
    const p = el.dataset.p;
    if (k === "bool") set(S.c, p, el.checked);
    else if (k === "euro") { const c = aCent(el.value); set(S.c, p, c); if (e.type === "change") el.value = eur(c); }
    else if (k === "dia") {
      const dias = get(S.c, p) || [];
      const d = Number(el.dataset.d);
      set(S.c, p, el.checked ? [...new Set([...dias, d])] : dias.filter((x) => x !== d));
    } else set(S.c, p, el.value);
    // Títulos que dependen del campo (se actualizan sin repintar para no perder el foco)
    document.querySelectorAll(`[data-bind="${CSS.escape(p)}"]`).forEach((n) => { n.textContent = String(get(S.c, p) || "Sin nombre"); });
    marcar();
    if (el.dataset.repintar) pintar();
  }
  document.addEventListener("input", alCambiar);
  document.addEventListener("change", alCambiar);

  // ── Vistas ──────────────────────────────────────────────────────────────────
  function vistaEntrada(mensaje) {
    app.innerHTML = `<div class="entrada"><form data-form-login>
      <img src="/img/logo-220.webp" alt="" />
      <h1>Panel Yukana</h1>
      <p>Entra para cambiar la carta, los precios y las promociones.</p>
      <label class="campo"><span>Contraseña</span><input type="password" name="password" autocomplete="current-password" required autofocus /></label>
      <p class="error" data-error>${h(mensaje || "")}</p>
      <button class="btn btn--prim" type="submit">Entrar</button>
    </form></div>`;
  }

  function vistaBarra() {
    const pest = [["carta", "Carta"], ["promos", "Promociones"], ["datos", "Horario y datos"], ["ayuda", "Ayuda"]];
    return `<div class="barra"><div class="barra__fila">
        <h1><img src="/img/logo-220.webp" alt="" />Panel <span class="modo" title="${S.modo === "github" ? "Los cambios se publican como commit en GitHub y Vercel despliega solo" : "Los cambios se guardan en data/contenido.json de este ordenador"}">${S.modo === "github" ? "Producción" : "Local"}</span></h1>
        <a class="btn btn--mini" href="/" target="_blank" rel="noopener">Ver la web</a>
        <button class="btn btn--mini" data-a="salir">Salir</button>
      </div>
      <div class="pestanas" role="tablist">${pest.map(([id, t]) => `<button role="tab" aria-selected="${S.tab === id}" data-a="tab" data-t="${id}">${t}</button>`).join("")}</div>
    </div>`;
  }

  function vistaCat(c, i) {
    const abierta = S.openCat === i;
    const ult = S.c.catalogo.categorias.length - 1;
    const cab = `<header class="acc__cab">
        <button class="acc__titulo" data-a="abrir-cat" data-i="${i}" aria-expanded="${abierta}"><span class="chev">▸</span><b data-bind="catalogo.categorias.${i}.nombre">${h(c.nombre || "Sin nombre")}</b><small>${c.productos.length} prod.</small>${c.visible ? "" : '<span class="chip">Oculta</span>'}</button>
        <button class="btn btn--mini" data-a="subir-cat" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Subir sección">↑</button>
        <button class="btn btn--mini" data-a="bajar-cat" data-i="${i}" ${i === ult ? "disabled" : ""} aria-label="Bajar sección">↓</button>
      </header>`;
    if (!abierta) return `<section class="acc${c.visible ? "" : " oculta"}">${cab}</section>`;
    const base = `catalogo.categorias.${i}`;
    const extra = c.tarjeta_extra;
    return `<section class="acc abierta${c.visible ? "" : " oculta"}">${cab}<div class="acc__cuerpo">
      <div class="fila2">${campo("Nombre de la sección", `${base}.nombre`, { max: 80 })}${campo("Nombre corto (pestaña)", `${base}.corto`, { max: 24 })}</div>
      <div class="fila3">
        ${campo("Color del título", `${base}.color`, { tipo: "select", opciones: COLORES })}
        ${campo("Opciones al pedir", `${base}.opciones`, { tipo: "select", opciones: OPCIONES })}
        ${campo("Prefijo en el pedido", `${base}.prefijo_pedido`, { ph: "Ej.: Campero ", max: 30 })}
      </div>
      ${campo("Nota bajo el título (opcional)", `${base}.nota`, { tipo: "textarea", ph: "Ej.: Elige entre **lomo** o **pollo**. Se puede usar **negrita**." })}
      <div class="chk">${check("Mostrar esta sección en la web", `${base}.visible`)}
        <label><input type="checkbox" data-a="extra-cat" data-i="${i}"${extra ? " checked" : ""} /> Tarjeta «propón tu plato»</label></div>
      ${extra ? `<div class="fila2">${campo("Título de la tarjeta", `${base}.tarjeta_extra.titulo`)}${campo("Texto del botón", `${base}.tarjeta_extra.boton`, { max: 24 })}</div>
        ${campo("Texto de la tarjeta", `${base}.tarjeta_extra.texto`, { tipo: "textarea" })}
        ${campo("Mensaje de WhatsApp que se envía", `${base}.tarjeta_extra.mensaje`, { max: 200 })}` : ""}
      <h3 class="subtitulo">Productos</h3>
      ${c.productos.map((p, j) => vistaProd(p, i, j, c.productos.length)).join("")}
      <div class="acciones"><button class="btn" data-a="nuevo-prod" data-i="${i}">+ Añadir producto</button>
        <button class="btn btn--peligro" data-a="borrar-cat" data-i="${i}">Eliminar sección</button></div>
    </div></section>`;
  }

  function vistaProd(p, i, j, n) {
    const b = `catalogo.categorias.${i}.productos.${j}`;
    return `<div class="prod${p.agotado ? " agotado" : ""}" data-prod="${i}.${j}">
      <div class="prod__top">${campo("Nombre", `${b}.nombre`, { max: 90 })}${campo("Precio (€)", `${b}.precio_cent`, { k: "euro", ph: "0,00" })}</div>
      <div class="fila2">${campo("Detalle junto al nombre (opcional)", `${b}.detalle`, { ph: "2 uds, opción vegana…", max: 40 })}${campo("Etiqueta (si no hay precio se muestra en su lugar)", `${b}.etiqueta`, { ph: "Próximamente, Vegano…", max: 30 })}</div>
      ${campo("Descripción", `${b}.descripcion`, { tipo: "textarea", max: 300 })}
      <div class="chk">${check("Destacado", `${b}.destacado`)}${check("Nuevo", `${b}.nuevo`)}${check("Agotado", `${b}.agotado`)}${check("Precio «desde»", `${b}.desde`)}</div>
      <div class="prod__bar">
        <button class="btn btn--mini" data-a="subir-prod" data-i="${i}" data-j="${j}" ${j === 0 ? "disabled" : ""} aria-label="Subir">↑</button>
        <button class="btn btn--mini" data-a="bajar-prod" data-i="${i}" data-j="${j}" ${j === n - 1 ? "disabled" : ""} aria-label="Bajar">↓</button>
        <button class="btn btn--mini" data-a="dup-prod" data-i="${i}" data-j="${j}">Duplicar</button>
        <button class="btn btn--mini btn--peligro" data-a="borrar-prod" data-i="${i}" data-j="${j}">Eliminar</button>
      </div></div>`;
  }

  function vistaCarta() {
    const cs = S.c.catalogo.categorias;
    return `<p class="intro">Toca una sección para abrirla. Los precios se escriben como 13,00. Lo que ocultes o marques como agotado no se podrá pedir.</p>
      ${cs.map(vistaCat).join("")}
      <div class="acciones"><button class="btn btn--prim" data-a="nueva-cat">+ Nueva sección</button></div>
      <h3 class="subtitulo">General</h3>
      <div class="acc"><div class="acc__cuerpo">
        <div class="chk">${check("Los precios incluyen IVA", "catalogo.iva_incluido")}</div>
        ${campo("Nota general al final de la carta (alergias, etc.)", "catalogo.nota", { tipo: "textarea" })}
      </div></div>`;
  }

  function vistaPromo(p, i) {
    const abierta = S.openPromo === i;
    const base = `promociones.${i}`;
    const n = S.c.promociones.length;
    const cab = `<header class="acc__cab">
      <button class="acc__titulo" data-a="abrir-promo" data-i="${i}" aria-expanded="${abierta}"><span class="chev">▸</span><b data-bind="${base}.titulo">${h(p.titulo || "Sin título")}</b>
        <span class="chip ${p.activa ? "chip--ok" : ""}">${p.activa ? "Activa" : "Pausada"}</span>${p.banner ? '<span class="chip">Banner</span>' : ""}</button>
      <button class="btn btn--mini" data-a="subir-promo" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button>
      <button class="btn btn--mini" data-a="bajar-promo" data-i="${i}" ${i === n - 1 ? "disabled" : ""} aria-label="Bajar">↓</button></header>`;
    if (!abierta) return `<section class="acc">${cab}</section>`;
    return `<section class="acc abierta">${cab}<div class="acc__cuerpo">
      <div class="chk">${check("Activa (se ve en la web)", `${base}.activa`)}${check("Mostrar también como banner arriba del todo", `${base}.banner`)}</div>
      ${campo("Título", `${base}.titulo`, { max: 80 })}
      ${campo("Cuándo (texto bajo el cartel)", `${base}.dias_texto`, { ph: "Viernes, sábados y domingos · de 14:00 a 16:00", max: 120 })}
      ${campo("Texto", `${base}.texto`, { tipo: "textarea", ph: "Con tu **hamburguesa gourmet**, las **patatas** van incluidas." })}
      ${campo("Destacado (el sello grande)", `${base}.destacado`, { ph: "¡Gratis!, 2x1, -20 %…", max: 30 })}
      <div><span class="ayuda">Días en que se aplica (para el aviso «la próxima: …» y «¡ahora mismo!»)</span>
        <div class="dias">${DIAS_CORTOS.map(([d, l]) => `<label title="${DIAS.find((x, k) => (k + 1) % 7 === d)[1]}"><input type="checkbox" data-p="${base}.dias" data-k="dia" data-d="${d}"${(p.dias || []).includes(d) ? " checked" : ""} />${l}</label>`).join("")}</div></div>
      <div class="fila2">${campo("Hora de inicio", `${base}.hora_desde`, { tipo: "time" })}${campo("Hora de fin", `${base}.hora_hasta`, { tipo: "time" })}</div>
      <div class="fila2">${campo("Vigente desde (opcional)", `${base}.desde`, { tipo: "date" })}${campo("Vigente hasta (opcional)", `${base}.hasta`, { tipo: "date" })}</div>
      <div class="fila2">${campo("Enlace del botón (https://…, opcional)", `${base}.enlace`, { max: 300 })}${campo("Texto del botón", `${base}.enlace_texto`, { max: 30, ph: "Ver más" })}</div>
      <div class="acciones"><button class="btn" data-a="dup-promo" data-i="${i}">Duplicar</button><button class="btn btn--peligro" data-a="borrar-promo" data-i="${i}">Eliminar promoción</button></div>
    </div></section>`;
  }

  function vistaPromos() {
    return `<p class="intro">Las promociones activas salen en la sección «Promo» de la web. Si no hay ninguna activa, la sección y su enlace desaparecen. Para ocultar una un tiempo, pausa en vez de borrar.</p>
      ${S.c.promociones.map(vistaPromo).join("") || '<p class="ayuda">No hay promociones todavía.</p>'}
      <div class="acciones"><button class="btn btn--prim" data-a="nueva-promo">+ Nueva promoción</button></div>`;
  }

  function vistaTramos(d) {
    const t = S.c.horario.semana[d] || [];
    return `<div class="tramos">${t.length ? t.map((_, k) => `<span class="tramo">
        <input type="time" data-p="horario.semana.${d}.${k}.0" data-k="text" value="${h(t[k][0])}" aria-label="Abre" /> a
        <input type="time" data-p="horario.semana.${d}.${k}.1" data-k="text" value="${h(t[k][1])}" aria-label="Cierra" />
        <button class="btn btn--mini" data-a="quitar-tramo" data-d="${d}" data-k="${k}" aria-label="Quitar tramo">×</button></span>`).join("") : '<span class="cerrado">Cerrado</span>'}
      ${t.length < 3 ? `<button class="btn btn--mini" data-a="nuevo-tramo" data-d="${d}">+ Tramo</button>` : ""}</div>`;
  }

  function vistaDatos() {
    const ex = S.c.horario.excepciones;
    return `<p class="intro">Si cierras de madrugada (por ejemplo, de 18:00 a 01:00), pon la hora de cierre del día siguiente: la web lo entiende.</p>
      <h3 class="subtitulo">Horario de la semana</h3>
      <div class="acc"><div class="acc__cuerpo">${DIAS.map(([d, n]) => `<div class="hora-dia"><b>${n}</b>${vistaTramos(d)}</div>`).join("")}
        ${campo("Nota de horario (opcional)", "horario.nota", { max: 200 })}</div></div>
      <h3 class="subtitulo">Días especiales (vacaciones, festivos)</h3>
      <div class="acc"><div class="acc__cuerpo">${ex.map((e, i) => `<div class="prod">
          <div class="fila2">${campo("Desde", `horario.excepciones.${i}.desde`, { tipo: "date" })}${campo("Hasta", `horario.excepciones.${i}.hasta`, { tipo: "date" })}</div>
          <div class="chk">${check("Cerrado todo el día", `horario.excepciones.${i}.cerrado`)}</div>
          ${e.cerrado ? "" : `<div class="tramos">${(e.tramos || []).map((t, k) => `<span class="tramo"><input type="time" data-p="horario.excepciones.${i}.tramos.${k}.0" data-k="text" value="${h(t[0])}" /> a <input type="time" data-p="horario.excepciones.${i}.tramos.${k}.1" data-k="text" value="${h(t[1])}" /></span>`).join("")}<button class="btn btn--mini" data-a="tramo-exc" data-i="${i}">+ Tramo</button></div>`}
          ${campo("Motivo (opcional)", `horario.excepciones.${i}.motivo`, { max: 80, ph: "Vacaciones, festivo…" })}
          <div class="prod__bar"><button class="btn btn--mini btn--peligro" data-a="borrar-exc" data-i="${i}">Eliminar</button></div></div>`).join("") || '<p class="ayuda">Sin días especiales.</p>'}
        <div class="acciones"><button class="btn" data-a="nueva-exc">+ Añadir día especial</button></div></div></div>
      <h3 class="subtitulo">Contacto</h3>
      <div class="acc"><div class="acc__cuerpo">
        <div class="fila2">${campo("Teléfono", "contacto.telefono", { max: 30 })}${campo("WhatsApp (recibe los pedidos)", "contacto.whatsapp", { max: 30 })}</div>
        <div class="fila2">${campo("Dirección", "contacto.direccion")}${campo("Código postal", "contacto.cp", { max: 10 })}</div>
        <div class="fila2">${campo("Localidad", "contacto.localidad")}${campo("Provincia", "contacto.provincia")}</div>
        ${campo("Email", "contacto.email", { tipo: "email" })}
        ${campo("Enlace de «Cómo llegar» (Google Maps)", "contacto.mapa", { max: 300 })}
        <div class="fila3">${campo("Instagram", "contacto.instagram", { max: 300, ph: "https://…" })}${campo("Facebook", "contacto.facebook", { max: 300, ph: "https://…" })}${campo("TikTok", "contacto.tiktok", { max: 300, ph: "https://…" })}</div>
      </div></div>`;
  }

  function vistaAyuda() {
    const gh = S.modo === "github";
    return `<div class="acc"><div class="acc__cuerpo">
      <h3 class="subtitulo">Cómo funciona</h3>
      <p class="ayuda">${gh
        ? "Al pulsar «Guardar y publicar» los cambios se guardan en GitHub y la web se actualiza sola en 1 o 2 minutos. En tu ordenador, ejecuta <b>npm run sync</b> para traerlos y tener lo mismo en local."
        : "Estás en local: «Guardar» escribe data/contenido.json de este ordenador. Para publicarlo, haz commit y push a GitHub; Vercel lo despliega solo."}</p>
      <h3 class="subtitulo">Consejos</h3>
      <p class="ayuda">• Para poner algo en <b>negrita</b> en notas y textos de promociones: **así**.<br>
      • Un producto sin precio y con etiqueta (por ejemplo «Próximamente») se muestra sin botón de añadir.<br>
      • «Opciones al pedir» abre la ventana de carne y acompañamiento (gourmet) o de extras (smash) al tocar el +.<br>
      • «Prefijo en el pedido» es lo que se antepone al nombre en el mensaje de WhatsApp (Campero Serranito, Papa Pulled pork…).<br>
      • Las secciones ocultas siguen guardadas: puedes volver a mostrarlas cuando quieras (las bebidas están así hasta poner sus precios).</p>
    </div></div>`;
  }

  function pintar() {
    const y = window.scrollY;
    const cuerpo = { carta: vistaCarta, promos: vistaPromos, datos: vistaDatos, ayuda: vistaAyuda }[S.tab]();
    app.innerHTML = `${vistaBarra()}<main>${cuerpo}</main>
      <div class="pie-guardar"><div><span data-estado-guardado></span><button class="btn btn--prim" data-a="guardar">Guardar y publicar</button></div></div>`;
    barraGuardar();
    window.scrollTo(0, y);
  }
  function barraGuardar() {
    const s = $("[data-estado-guardado]"), b = $('[data-a="guardar"]');
    if (!s || !b) return;
    s.textContent = S.guardando ? "Guardando…" : S.dirty ? "Hay cambios sin guardar" : `Todo guardado · versión ${S.c.version}`;
    s.classList.toggle("sucio", S.dirty && !S.guardando);
    b.disabled = S.guardando;
  }

  // ── Acciones ────────────────────────────────────────────────────────────────
  const nuevoId = (t) => `${t}-${Date.now().toString(36)}`;
  const cats = () => S.c.catalogo.categorias;

  const ACCIONES = {
    tab: (d) => { S.tab = d.t; pintar(); window.scrollTo(0, 0); },
    "abrir-cat": (d) => { S.openCat = S.openCat === +d.i ? -1 : +d.i; pintar(); },
    "subir-cat": (d) => { if (mover(cats(), +d.i, -1)) { S.openCat = +d.i - 1; marcar(); pintar(); } },
    "bajar-cat": (d) => { if (mover(cats(), +d.i, 1)) { S.openCat = +d.i + 1; marcar(); pintar(); } },
    "nueva-cat": () => { cats().push({ id: nuevoId("seccion"), nombre: "Nueva sección", corto: "Nueva", color: "rosa", nota: "", opciones: "", prefijo_pedido: "", visible: true, tarjeta_extra: null, productos: [] }); S.openCat = cats().length - 1; marcar(); pintar(); enfocar(`catalogo.categorias.${S.openCat}.nombre`); },
    "borrar-cat": (d) => { const c = cats()[+d.i]; if (!confirm(`¿Eliminar la sección «${c.nombre}» con sus ${c.productos.length} productos? No se puede deshacer.`)) return; cats().splice(+d.i, 1); S.openCat = -1; marcar(); pintar(); },
    "extra-cat": (d, el) => { const c = cats()[+d.i]; c.tarjeta_extra = el.checked ? { titulo: "¡Crea tu plato!", texto: "Propón tu combinación favorita.", boton: "Proponer", mensaje: "¡Hola! Os propongo un plato para la carta: " } : null; marcar(); pintar(); },
    "nuevo-prod": (d) => { const c = cats()[+d.i]; c.productos.push({ id: nuevoId("producto"), nombre: "Nuevo producto", detalle: "", descripcion: "", precio_cent: null, desde: false, agotado: false, nuevo: true, destacado: false, etiqueta: "" }); marcar(); pintar(); enfocar(`catalogo.categorias.${d.i}.productos.${c.productos.length - 1}.nombre`, true); },
    "subir-prod": (d) => { if (mover(cats()[+d.i].productos, +d.j, -1)) { marcar(); pintar(); } },
    "bajar-prod": (d) => { if (mover(cats()[+d.i].productos, +d.j, 1)) { marcar(); pintar(); } },
    "dup-prod": (d) => { const ps = cats()[+d.i].productos; const c = JSON.parse(JSON.stringify(ps[+d.j])); c.id = nuevoId("producto"); c.nombre += " (copia)"; ps.splice(+d.j + 1, 0, c); marcar(); pintar(); },
    "borrar-prod": (d) => { const ps = cats()[+d.i].productos; if (!confirm(`¿Eliminar «${ps[+d.j].nombre}»?`)) return; ps.splice(+d.j, 1); marcar(); pintar(); },

    "abrir-promo": (d) => { S.openPromo = S.openPromo === +d.i ? -1 : +d.i; pintar(); },
    "subir-promo": (d) => { if (mover(S.c.promociones, +d.i, -1)) { S.openPromo = +d.i - 1; marcar(); pintar(); } },
    "bajar-promo": (d) => { if (mover(S.c.promociones, +d.i, 1)) { S.openPromo = +d.i + 1; marcar(); pintar(); } },
    "nueva-promo": () => { S.c.promociones.push({ id: nuevoId("promo"), activa: true, banner: false, titulo: "Nueva promoción", dias_texto: "", texto: "", destacado: "", dias: [], hora_desde: "", hora_hasta: "", desde: "", hasta: "", enlace: "", enlace_texto: "" }); S.openPromo = S.c.promociones.length - 1; marcar(); pintar(); enfocar(`promociones.${S.openPromo}.titulo`, true); },
    "dup-promo": (d) => { const c = JSON.parse(JSON.stringify(S.c.promociones[+d.i])); c.id = nuevoId("promo"); c.titulo += " (copia)"; c.activa = false; S.c.promociones.splice(+d.i + 1, 0, c); S.openPromo = +d.i + 1; marcar(); pintar(); },
    "borrar-promo": (d) => { const p = S.c.promociones[+d.i]; if (!confirm(`¿Eliminar la promoción «${p.titulo}»? Si solo quieres quitarla un tiempo, mejor desmarca «Activa».`)) return; S.c.promociones.splice(+d.i, 1); S.openPromo = -1; marcar(); pintar(); },

    "nuevo-tramo": (d) => { (S.c.horario.semana[d.d] ||= []).push(["13:00", "01:00"]); marcar(); pintar(); },
    "quitar-tramo": (d) => { S.c.horario.semana[d.d].splice(+d.k, 1); marcar(); pintar(); },
    "nueva-exc": () => { const hoy = new Date().toISOString().slice(0, 10); S.c.horario.excepciones.push({ desde: hoy, hasta: hoy, cerrado: true, tramos: [], motivo: "" }); marcar(); pintar(); },
    "borrar-exc": (d) => { S.c.horario.excepciones.splice(+d.i, 1); marcar(); pintar(); },
    "tramo-exc": (d) => { (S.c.horario.excepciones[+d.i].tramos ||= []).push(["13:00", "01:00"]); marcar(); pintar(); },

    guardar: guardar,
    salir: async () => {
      if (S.dirty && !confirm("Hay cambios sin guardar. ¿Salir igualmente?")) return;
      S.dirty = false;
      try { await api("/api/logout", { method: "POST", body: "{}" }); } catch (e) { /* da igual */ }
      vistaEntrada();
    },
  };

  function enfocar(p, scroll) {
    const el = document.querySelector(`[data-p="${CSS.escape(p)}"]`);
    if (el) { el.focus(); el.select && el.select(); if (scroll) el.scrollIntoView({ block: "center" }); }
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]");
    if (!b || b.tagName === "INPUT") return;
    const f = ACCIONES[b.dataset.a];
    if (f) f(b.dataset, b);
  });
  // El checkbox «tarjeta propón» es un data-a sobre un input: se gestiona en change.
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.tagName === "INPUT" && el.dataset.a && ACCIONES[el.dataset.a]) ACCIONES[el.dataset.a](el.dataset, el);
  });

  async function guardar() {
    if (S.guardando) return;
    if (!S.dirty) { avisar("No hay cambios que guardar."); return; }
    S.guardando = true; barraGuardar();
    try {
      const r = await api("/api/contenido", { method: "PUT", body: JSON.stringify({ contenido: S.c }) });
      S.c = r.contenido; S.modo = r.modo; S.dirty = false;
      avisar(r.modo === "github" ? "Guardado. La web se actualiza sola en 1 o 2 minutos." : "Guardado en data/contenido.json. Recarga la web local para verlo.");
    } catch (e) {
      if (e.status === 401) { avisar("La sesión caducó. Entra otra vez; tus cambios siguen aquí.", true); vistaEntrada("La sesión caducó. Vuelve a entrar."); S.pendiente = true; return; }
      avisar(`No se pudo guardar: ${e.message}`, true);
    } finally {
      S.guardando = false;
      if (document.querySelector(".barra")) pintar();
    }
  }

  // ── Arranque ────────────────────────────────────────────────────────────────
  async function cargar() {
    const r = await api("/api/contenido");
    S.modo = r.modo;
    if (!S.pendiente) { S.c = r.contenido; S.dirty = false; }
    S.pendiente = false;
    pintar();
  }

  document.addEventListener("submit", async (e) => {
    const f = e.target.closest("[data-form-login]");
    if (!f) return;
    e.preventDefault();
    const err = $("[data-error]", f);
    err.textContent = "";
    try {
      await api("/api/login", { method: "POST", body: JSON.stringify({ password: f.password.value }) });
      await cargar();
    } catch (x) { err.textContent = x.message; f.password.select(); }
  });

  window.addEventListener("beforeunload", (e) => { if (S.dirty) { e.preventDefault(); e.returnValue = ""; } });

  (async () => {
    try {
      const s = await api("/api/sesion");
      S.modo = s.modo;
      if (!s.configurado) { vistaEntrada("El acceso no está configurado en este servidor (falta ADMIN_PASSWORD / ADMIN_SECRET)."); return; }
      if (s.autenticado) await cargar(); else vistaEntrada();
    } catch (e) { vistaEntrada(`No se pudo conectar: ${e.message}`); }
  })();
})();
