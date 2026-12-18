/* Panel de administración de Yukana Burger  (https://yukana.es/app)
   Pestañas: Secciones · Productos · Acompañantes · Promociones · Horario y datos.
   Todo se guarda en data/contenido.json (en local, en disco; en producción, como commit en GitHub). */
(() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const h = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const DIAS = [["lun", "Lunes"], ["mar", "Martes"], ["mie", "Miércoles"], ["jue", "Jueves"], ["vie", "Viernes"], ["sab", "Sábado"], ["dom", "Domingo"]];
  const DIAS_CORTOS = [[1, "L"], [2, "M"], [3, "X"], [4, "J"], [5, "V"], [6, "S"], [0, "D"]];
  const COLORES = [["rosa", "Rosa"], ["turquesa", "Turquesa"], ["naranja", "Naranja"]];
  const ESTADOS = [["disponible", "Disponible"], ["agotado", "Agotado (no se puede pedir)"], ["proximamente", "Próximamente (no se puede pedir)"]];
  const ESTADO_TXT = { disponible: "", agotado: "Agotado", proximamente: "Próximamente" };

  // S.c = contenido · S.m = ventana emergente abierta { tipo, i, d (borrador) }
  const S = { c: null, modo: "local", tab: "secciones", filtro: "", busca: "", openPromo: -1, dirty: false, guardando: false, m: null };
  const R = { cur: null }; // objeto sobre el que leen los campos (contenido o borrador)
  const app = $("#app");
  const modal = $("#modal");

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
  const eurTxt = (c) => (c === null || c === undefined ? "—" : eur(c) + " €");
  function aCent(t) {
    const s = String(t).replace(/\s|€/g, "").replace(",", ".");
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
  }
  const mover = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
  const clonar = (o) => JSON.parse(JSON.stringify(o));
  const marcar = () => { S.dirty = true; barraGuardar(); };
  const nuevoId = (t) => `${t}-${Date.now().toString(36)}`;
  const cats = () => S.c.catalogo.categorias;
  const pregs = () => S.c.preguntas;

  // ── Campos enlazados al estado (o al borrador de la ventana) ────────────────
  // k: text (por defecto) · bool · euro · dia · num · lista
  function campo(etiqueta, p, o = {}) {
    const v = get(R.cur, p);
    const tipo = o.tipo || "text";
    const comun = `data-p="${h(p)}" data-k="${o.k || "text"}"`;
    let ctrl;
    if (tipo === "textarea") ctrl = `<textarea ${comun} rows="${o.filas || 2}" maxlength="${o.max || 400}" placeholder="${h(o.ph || "")}">${h(v)}</textarea>`;
    else if (tipo === "select") ctrl = `<select ${comun}>${o.opciones.map(([val, txt]) => `<option value="${h(val)}"${String(val) === String(v) ? " selected" : ""}>${h(txt)}</option>`).join("")}</select>`;
    else ctrl = `<input ${comun} type="${tipo}" value="${h(o.k === "euro" ? eur(v) : v)}" maxlength="${o.max || 120}" placeholder="${h(o.ph || "")}"${o.k === "euro" ? ' inputmode="decimal"' : ""} />`;
    return `<label class="campo${o.clase ? " " + o.clase : ""}"><span>${h(etiqueta)}</span>${ctrl}</label>`;
  }
  const check = (etiqueta, p) => `<label><input type="checkbox" data-p="${h(p)}" data-k="bool"${get(R.cur, p) ? " checked" : ""} /> ${h(etiqueta)}</label>`;

  function alCambiar(e) {
    const el = e.target.closest("[data-p]");
    if (!el) return;
    const enModal = !!el.closest("dialog");
    const raiz = enModal ? S.m && S.m.d : S.c;
    if (!raiz) return;
    const k = el.dataset.k || "text";
    if (e.type === "input" && k !== "text" && k !== "euro") return;
    if (e.type === "change" && k === "text" && el.tagName !== "SELECT") return; // los de texto ya se guardaron al teclear
    const p = el.dataset.p;
    if (k === "bool") set(raiz, p, el.checked);
    else if (k === "euro") { const c = aCent(el.value); set(raiz, p, c); if (e.type === "change") el.value = eur(c); }
    else if (k === "num") set(raiz, p, Number(el.value));
    else if (k === "lista") {
      const l = get(raiz, p) || [];
      set(raiz, p, el.checked ? [...new Set([...l, el.dataset.v])] : l.filter((x) => x !== el.dataset.v));
    } else if (k === "dia") {
      const dias = get(raiz, p) || [];
      const d = Number(el.dataset.d);
      set(raiz, p, el.checked ? [...new Set([...dias, d])] : dias.filter((x) => x !== d));
    } else set(raiz, p, el.value);
    document.querySelectorAll(`[data-bind="${CSS.escape(p)}"]`).forEach((n) => { n.textContent = String(get(raiz, p) || "Sin nombre"); });
    if (!enModal) marcar();
  }
  document.addEventListener("input", alCambiar);
  document.addEventListener("change", alCambiar);

  // ── Entrada y barra ─────────────────────────────────────────────────────────
  function vistaEntrada(mensaje) {
    if (modal.open) modal.close();
    app.innerHTML = `<div class="entrada"><form data-form-login>
      <img src="/img/logo-220.webp" alt="" />
      <h1>Panel Yukana</h1>
      <p>Entra para cambiar la carta, los precios y las promociones.</p>
      <label class="campo"><span>Contraseña</span><input type="password" name="password" autocomplete="current-password" required autofocus /></label>
      <p class="error" data-error>${h(mensaje || "")}</p>
      <button class="btn btn--prim" type="submit">Entrar</button>
    </form></div>`;
  }

  const PESTANAS = [["secciones", "Secciones"], ["productos", "Productos"], ["acomp", "Acompañantes"], ["promos", "Promociones"], ["datos", "Horario y datos"], ["ayuda", "Ayuda"]];
  function vistaBarra() {
    return `<div class="barra"><div class="barra__fila">
        <h1><img src="/img/logo-220.webp" alt="" />Panel <span class="modo" title="${S.modo === "github" ? "Los cambios se publican como commit en GitHub y Vercel despliega solo" : "Los cambios se guardan en data/contenido.json de este ordenador"}">${S.modo === "github" ? "Producción" : "Local"}</span></h1>
        <a class="btn btn--mini" href="/" target="_blank" rel="noopener">Ver la web</a>
        <button class="btn btn--mini" data-a="salir">Salir</button>
      </div>
      <div class="pestanas" role="tablist">${PESTANAS.map(([id, t]) => `<button role="tab" aria-selected="${S.tab === id}" data-a="tab" data-t="${id}">${t}</button>`).join("")}</div>
    </div>`;
  }

  const flechas = (a, i, n, extra = "") => `<button class="btn btn--mini" data-a="subir-${a}" data-i="${i}" ${extra} ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button><button class="btn btn--mini" data-a="bajar-${a}" data-i="${i}" ${extra} ${i === n - 1 ? "disabled" : ""} aria-label="Bajar">↓</button>`;

  // ── Pestaña: Secciones ──────────────────────────────────────────────────────
  function vistaSecciones() {
    const cs = cats();
    const filas = cs.map((c, i) => {
      const usa = (c.usa_preguntas || []).map((id) => (pregs().find((g) => g.id === id) || {}).pregunta).filter(Boolean);
      return `<div class="fila${c.visible ? "" : " oculta"}">
        <button class="fila__main" data-a="editar-sec" data-i="${i}">
          <b>${h(c.nombre)}</b>
          <small>${c.productos.length} producto${c.productos.length === 1 ? "" : "s"}${usa.length ? " · pregunta: " + h(usa.join(", ")) : ""}</small>
          ${c.visible ? "" : '<span class="chip">Oculta en la web</span>'}
        </button>
        ${flechas("sec", i, cs.length)}
        <button class="btn btn--mini" data-a="editar-sec" data-i="${i}">Editar</button>
      </div>`;
    }).join("");
    return `<p class="intro">Las secciones son los bloques de la carta (Gourmet, Smash, Camperos…). Toca una para editarla, o usa las flechas para cambiar el orden.</p>
      <div class="lista">${filas || '<p class="ayuda">Todavía no hay secciones.</p>'}</div>
      <div class="acciones"><button class="btn btn--prim" data-a="nueva-sec">+ Nueva sección</button></div>
      <h3 class="subtitulo">General</h3>
      <div class="acc"><div class="acc__cuerpo">
        <div class="chk">${check("Los precios incluyen IVA", "catalogo.iva_incluido")}</div>
        ${campo("Nota al final de la carta (alergias, etc.)", "catalogo.nota", { tipo: "textarea" })}
      </div></div>`;
  }

  function modalSeccion() {
    const d = S.m.d, nuevo = S.m.i < 0;
    R.cur = d;
    const todas = pregs();
    return `<header class="modal__cab"><h2>${nuevo ? "Nueva sección" : "Editar sección"}</h2><button class="btn btn--mini" data-a="cerrar-modal" aria-label="Cerrar">×</button></header>
      <div class="modal__cuerpo">
        <div class="fila2">${campo("Nombre de la sección", "nombre", { max: 80, ph: "Ej.: Hamburguesas gourmet" })}${campo("Color del título", "color", { tipo: "select", opciones: COLORES })}</div>
        ${campo("Descripción bajo el título (opcional)", "nota", { tipo: "textarea", ph: "Ej.: Elige entre **lomo** o **pollo**. Se puede usar **negrita**." })}
        <div>
          <span class="etq">Preguntas al pedir un plato de esta sección</span>
          <p class="ayuda">Al tocar «+» en un plato, el cliente responde estas preguntas antes de añadirlo al pedido de WhatsApp. Se crean en la pestaña «Acompañantes».</p>
          <div class="chk chk--col">${todas.map((g) => `<label><input type="checkbox" data-p="usa_preguntas" data-k="lista" data-v="${h(g.id)}"${(d.usa_preguntas || []).includes(g.id) ? " checked" : ""} /> ${h(g.pregunta)} <small>(${g.tipo === "varias" ? "varias" : "una"} · ${g.items.length} opciones)</small></label>`).join("") || '<span class="ayuda">Aún no hay preguntas. Créalas en «Acompañantes».</span>'}</div>
        </div>
        <div class="chk">${check("Mostrar esta sección en la web", "visible")}</div>
        <details><summary>Opciones avanzadas</summary>
          <div class="fila2">${campo("Nombre corto (pestaña de arriba)", "corto", { max: 24, ph: "Si se deja vacío, usa el nombre" })}${campo("Texto delante del nombre en el pedido", "prefijo_pedido", { max: 30, ph: "Ej.: Campero " })}</div>
        </details>
      </div>
      <footer class="modal__pie">
        ${nuevo ? "" : '<button class="btn btn--peligro" data-a="borrar-sec">Eliminar</button>'}
        <span></span>
        <button class="btn" data-a="cerrar-modal">Cancelar</button>
        <button class="btn btn--prim" data-a="ok-sec">${nuevo ? "Crear sección" : "Aceptar"}</button>
      </footer>`;
  }

  // ── Pestaña: Productos ──────────────────────────────────────────────────────
  function listaProductos() {
    const q = S.busca.trim().toLowerCase();
    let hay = 0;
    const html = cats().map((c, i) => {
      if (S.filtro !== "" && String(i) !== String(S.filtro)) return "";
      const ps = c.productos.map((p, j) => [p, j]).filter(([p]) => !q || (p.nombre + " " + p.detalle + " " + p.descripcion).toLowerCase().includes(q));
      if (!ps.length && (q || S.filtro === "")) return "";
      hay += ps.length;
      return `<h3 class="subtitulo">${h(c.nombre)}${c.visible ? "" : " <span class='chip'>Oculta</span>"}</h3>
        <div class="lista">${ps.map(([p, j]) => `<div class="fila${p.estado !== "disponible" ? " oculta" : ""}">
          <button class="fila__main" data-a="editar-prod" data-i="${i}" data-j="${j}">
            <b>${h(p.nombre)}${p.detalle ? ` <small>(${h(p.detalle)})</small>` : ""}</b>
            <small>${h(p.descripcion).slice(0, 90)}</small>
            ${ESTADO_TXT[p.estado] ? `<span class="chip">${ESTADO_TXT[p.estado]}</span>` : ""}${p.destacado ? '<span class="chip chip--ok">Destacado</span>' : ""}
          </button>
          <span class="precio">${eurTxt(p.precio_cent)}</span>
          ${q ? "" : flechas("prod", j, c.productos.length, `data-s="${i}"`)}
          <button class="btn btn--mini" data-a="editar-prod" data-i="${i}" data-j="${j}">Editar</button>
        </div>`).join("") || '<p class="ayuda">Sin productos en esta sección.</p>'}</div>`;
    }).join("");
    return html || '<p class="ayuda">No se ha encontrado ningún producto.</p>';
  }
  function vistaProductos() {
    return `<p class="intro">Aquí ves y editas todos los platos con su precio. Toca uno para cambiarlo, o añade uno nuevo.</p>
      <div class="filtros">
        <label class="campo"><span>Sección</span><select data-filtro="sec"><option value="">Todas</option>${cats().map((c, i) => `<option value="${i}"${String(S.filtro) === String(i) ? " selected" : ""}>${h(c.nombre)}</option>`).join("")}</select></label>
        <label class="campo"><span>Buscar</span><input type="search" data-filtro="q" value="${h(S.busca)}" placeholder="Nombre del plato…" /></label>
        <button class="btn btn--prim" data-a="nuevo-prod">+ Añadir producto</button>
      </div>
      <div id="lista-prod">${listaProductos()}</div>`;
  }

  function modalProducto() {
    const d = S.m.d, nuevo = S.m.j < 0;
    R.cur = d;
    return `<header class="modal__cab"><h2>${nuevo ? "Nuevo producto" : "Editar producto"}</h2><button class="btn btn--mini" data-a="cerrar-modal" aria-label="Cerrar">×</button></header>
      <div class="modal__cuerpo">
        <div class="prod__top">${campo("Nombre", "p.nombre", { max: 90, ph: "Ej.: Ibérica" })}${campo("Precio (€)", "p.precio_cent", { k: "euro", ph: "0,00" })}</div>
        ${campo("Descripción / ingredientes", "p.descripcion", { tipo: "textarea", max: 300 })}
        <div class="fila2">
          ${campo("Sección", "sec", { tipo: "select", k: "num", opciones: cats().map((c, i) => [i, c.nombre]) })}
          ${campo("Estado", "p.estado", { tipo: "select", opciones: ESTADOS })}
        </div>
        <div class="chk">${check("Destacado (resalta el plato)", "p.destacado")}</div>
        <details><summary>Opciones avanzadas</summary>
          ${campo("Texto junto al nombre (opcional)", "p.detalle", { max: 40, ph: "2 uds, opción vegana…" })}
        </details>
      </div>
      <footer class="modal__pie">
        ${nuevo ? "" : '<button class="btn btn--peligro" data-a="borrar-prod">Eliminar</button><button class="btn" data-a="dup-prod">Duplicar</button>'}
        <span></span>
        <button class="btn" data-a="cerrar-modal">Cancelar</button>
        <button class="btn btn--prim" data-a="ok-prod">${nuevo ? "Añadir producto" : "Aceptar"}</button>
      </footer>`;
  }

  // ── Pestaña: Acompañantes (preguntas y opciones al pedir) ───────────────────
  function vistaAcomp() {
    const gs = pregs();
    return `<p class="intro">Son las preguntas que se hacen al pedir un plato: carne, acompañamiento, extras, «¿quieres quitar algo?»… Cada pregunta tiene sus opciones y, si hace falta, un suplemento de precio. Luego se asignan a las secciones desde la pestaña «Secciones».</p>
      <div class="lista">${gs.map((g, i) => {
        const donde = cats().filter((c) => (c.usa_preguntas || []).includes(g.id)).map((c) => c.nombre);
        return `<div class="fila">
          <button class="fila__main" data-a="editar-preg" data-i="${i}">
            <b>${h(g.pregunta)} <small>(${g.tipo === "varias" ? "puede elegir varias" : "elige una"})</small></b>
            <small>${h(g.items.map((it) => it.nombre + (it.extra_cent ? ` +${eur(it.extra_cent)} €` : "")).join(" · "))}</small>
            <span class="chip">${donde.length ? "En: " + h(donde.join(", ")) : "Sin usar"}</span>
          </button>
          ${flechas("preg", i, gs.length)}
          <button class="btn btn--mini" data-a="editar-preg" data-i="${i}">Editar</button>
        </div>`;
      }).join("") || '<p class="ayuda">Todavía no hay preguntas.</p>'}</div>
      <div class="acciones"><button class="btn btn--prim" data-a="nueva-preg">+ Nueva pregunta</button></div>`;
  }

  function modalPregunta() {
    const d = S.m.d, nuevo = S.m.i < 0;
    R.cur = d;
    const n = d.items.length;
    return `<header class="modal__cab"><h2>${nuevo ? "Nueva pregunta" : "Editar pregunta"}</h2><button class="btn btn--mini" data-a="cerrar-modal" aria-label="Cerrar">×</button></header>
      <div class="modal__cuerpo">
        ${campo("Pregunta que verá el cliente", "pregunta", { max: 80, ph: "Ej.: Acompañamiento" })}
        <div class="fila2">
          ${campo("Cómo se responde", "tipo", { tipo: "select", opciones: [["una", "Elige una opción"], ["varias", "Puede marcar varias"]] })}
          ${d.tipo === "varias" ? "" : campo("Opción «ninguna» (opcional)", "vacio_texto", { max: 30, ph: "Ej.: Sola. Vacío = la primera queda marcada" })}
        </div>
        <div>
          <span class="etq">Opciones</span>
          <div class="items">${d.items.map((it, k) => `<div class="item">
            <input data-p="items.${k}.nombre" data-k="text" value="${h(it.nombre)}" maxlength="60" placeholder="Nombre de la opción" aria-label="Nombre" />
            <input data-p="items.${k}.extra_cent" data-k="euro" value="${h(eur(it.extra_cent || 0) === "0,00" ? "" : eur(it.extra_cent))}" inputmode="decimal" placeholder="+ €" aria-label="Suplemento en euros" />
            <button class="btn btn--mini" data-a="subir-item" data-i="${k}" ${k === 0 ? "disabled" : ""} aria-label="Subir">↑</button>
            <button class="btn btn--mini" data-a="bajar-item" data-i="${k}" ${k === n - 1 ? "disabled" : ""} aria-label="Bajar">↓</button>
            <button class="btn btn--mini btn--peligro" data-a="borrar-item" data-i="${k}" aria-label="Quitar">×</button>
          </div>`).join("")}</div>
          <p class="ayuda">En «+ €» pon lo que suma al precio (déjalo vacío si no cuesta nada).</p>
          <div class="acciones"><button class="btn" data-a="nuevo-item">+ Añadir opción</button></div>
        </div>
      </div>
      <footer class="modal__pie">
        ${nuevo ? "" : '<button class="btn btn--peligro" data-a="borrar-preg">Eliminar</button>'}
        <span></span>
        <button class="btn" data-a="cerrar-modal">Cancelar</button>
        <button class="btn btn--prim" data-a="ok-preg">${nuevo ? "Crear pregunta" : "Aceptar"}</button>
      </footer>`;
  }

  // ── Pestaña: Promociones ────────────────────────────────────────────────────
  
  function vistaPromo(p, i) {
    const abierta = S.openPromo === i;
    const base = `promociones.${i}`;
    const n = S.c.promociones.length;
    const cab = `<header class="acc__cab">
      <button class="acc__titulo" data-a="abrir-promo" data-i="${i}" aria-expanded="${abierta}"><span class="chev">?</span><b data-bind="${base}.titulo">${h(p.titulo || "Sin título")}</b>
        <span class="chip ${p.activa ? "chip--ok" : ""}">${p.activa ? "Activa" : "Pausada"}</span>${p.banner ? '<span class="chip">Banner</span>' : ""}</button>
      <button class="btn btn--mini" data-a="subir-promo" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Subir">?</button>
      <button class="btn btn--mini" data-a="bajar-promo" data-i="${i}" ${i === n - 1 ? "disabled" : ""} aria-label="Bajar">?</button></header>`;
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

  // ── Horario y datos ─────────────────────────────────────────────────────────
  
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

  
  // ── Pestaña: Ayuda (y cambio de contraseña) ─────────────────────────────────
  function vistaAyuda() {
    const gh = S.modo === "github";
    return `<h3 class="subtitulo">Cambiar la contraseña</h3>
      <div class="acc"><div class="acc__cuerpo">
        <form class="clave" data-form-clave autocomplete="off">
          <label class="campo"><span>Contraseña actual</span><input type="password" name="actual" autocomplete="current-password" required /></label>
          <label class="campo"><span>Contraseña nueva (mínimo 8 caracteres)</span><input type="password" name="nueva" autocomplete="new-password" minlength="8" maxlength="100" required /></label>
          <label class="campo"><span>Repite la contraseña nueva</span><input type="password" name="repite" autocomplete="new-password" minlength="8" maxlength="100" required /></label>
          <p class="error" data-error-clave></p>
          <div class="acciones"><button class="btn btn--prim" type="submit">Cambiar contraseña</button></div>
        </form>
      </div></div>
      <h3 class="subtitulo">Cómo funciona</h3>
      <div class="acc"><div class="acc__cuerpo"><p class="ayuda">
        • Para entrar al panel: mantén pulsado el logo de la web 3 segundos, o ve a <b>yukana.es/app</b>.<br>
        • <b>Secciones</b>: los bloques de la carta. <b>Productos</b>: los platos y sus precios. <b>Acompañantes</b>: las preguntas que se hacen al pedir (carne, extras, quitar ingredientes…).<br>
        • Los cambios no se ven en la web hasta pulsar <b>Guardar y publicar</b>. ${gh ? "La web se actualiza sola en 1 o 2 minutos." : "Estás en local: se guarda en este ordenador."}<br>
        • Para poner algo en <b>negrita</b> en descripciones y promociones: **así**.<br>
        • Los pedidos llegan por WhatsApp sin hora: son para recoger lo antes posible.
      </p></div></div>`;
  }

  document.addEventListener("submit", async (e) => {
    const f = e.target.closest("[data-form-clave]");
    if (!f) return;
    e.preventDefault();
    const err = $("[data-error-clave]", f);
    err.textContent = "";
    if (f.nueva.value !== f.repite.value) { err.textContent = "Las dos contraseñas nuevas no coinciden."; f.repite.select(); return; }
    if (f.nueva.value === f.actual.value) { err.textContent = "La nueva tiene que ser distinta de la actual."; return; }
    const b = f.querySelector("button"); b.disabled = true; b.textContent = "Cambiando…";
    try {
      await api("/api/clave", { method: "POST", body: JSON.stringify({ actual: f.actual.value, nueva: f.nueva.value }) });
      f.reset();
      avisar("Contraseña cambiada. La próxima vez entra con la nueva.");
    } catch (x) {
      if (x.status === 401) { vistaEntrada("La sesión caducó. Vuelve a entrar."); return; }
      err.textContent = x.message;
    } finally { b.disabled = false; b.textContent = "Cambiar contraseña"; }
  });

  // ── Pintado ─────────────────────────────────────────────────────────────────
  function pintar() {
    const y = window.scrollY;
    R.cur = S.c;
    const cuerpo = { secciones: vistaSecciones, productos: vistaProductos, acomp: vistaAcomp, promos: vistaPromos, datos: vistaDatos, ayuda: vistaAyuda }[S.tab]();
    app.innerHTML = `${vistaBarra()}<main>${cuerpo}</main>
      <div class="pie-guardar"><div><span data-estado-guardado></span><button class="btn btn--prim" data-a="guardar">Guardar y publicar</button></div></div>`;
    barraGuardar();
    window.scrollTo(0, y);
  }
  function barraGuardar() {
    const s = $("[data-estado-guardado]"), b = $('[data-a="guardar"]');
    if (!s || !b) return;
    s.textContent = S.guardando ? "Guardando…" : S.dirty ? "Hay cambios sin publicar" : `Todo publicado · versión ${S.c.version}`;
    s.classList.toggle("sucio", S.dirty && !S.guardando);
    b.disabled = S.guardando;
  }

  // ── Ventanas emergentes ─────────────────────────────────────────────────────
  const MODALES = { sec: modalSeccion, prod: modalProducto, preg: modalPregunta };
  function pintarModal(foco) {
    const sc = modal.querySelector(".modal__cuerpo");
    const y = sc ? sc.scrollTop : 0;
    modal.innerHTML = MODALES[S.m.tipo]();
    R.cur = S.c;
    if (!modal.open) modal.showModal();
    const nc = modal.querySelector(".modal__cuerpo");
    if (nc) nc.scrollTop = y;
    if (foco) { const el = modal.querySelector(foco); if (el) { el.focus(); el.select && el.select(); } }
  }
  function abrir(m, foco) { S.m = m; pintarModal(foco); }
  modal.addEventListener("close", () => { S.m = null; modal.innerHTML = ""; });
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.close(); });
  modal.addEventListener("cancel", () => { /* Esc cierra sin guardar */ });

  // ── Acciones ────────────────────────────────────────────────────────────────
  const cerrarYPintar = () => { modal.close(); marcar(); pintar(); };

  const ACCIONES = {
    tab: (d) => { S.tab = d.t; pintar(); window.scrollTo(0, 0); },
    "cerrar-modal": () => modal.close(),

    // Secciones
    "subir-sec": (d) => { if (mover(cats(), +d.i, -1)) { marcar(); pintar(); } },
    "bajar-sec": (d) => { if (mover(cats(), +d.i, 1)) { marcar(); pintar(); } },
    "nueva-sec": () => abrir({ tipo: "sec", i: -1, d: { id: nuevoId("seccion"), nombre: "", corto: "", color: COLORES[cats().length % 3][0], nota: "", usa_preguntas: [], prefijo_pedido: "", visible: true, tarjeta_extra: null, productos: [] } }, '[data-p="nombre"]'),
    "editar-sec": (d) => abrir({ tipo: "sec", i: +d.i, d: clonar(cats()[+d.i]) }),
    "ok-sec": () => {
      const dr = S.m.d;
      dr.nombre = dr.nombre.trim();
      if (!dr.nombre) { avisar("Pon un nombre a la sección.", true); return; }
      if (S.m.i < 0) cats().push(dr); else { dr.productos = cats()[S.m.i].productos; cats()[S.m.i] = dr; }
      cerrarYPintar();
    },
    "borrar-sec": () => {
      const c = cats()[S.m.i];
      if (!confirm(`¿Eliminar la sección «${c.nombre}» con sus ${c.productos.length} productos? No se puede deshacer.`)) return;
      cats().splice(S.m.i, 1); cerrarYPintar();
    },

    // Productos
    "nuevo-prod": () => {
      if (!cats().length) { avisar("Primero crea una sección.", true); return; }
      const sec = S.filtro !== "" ? +S.filtro : 0;
      abrir({ tipo: "prod", i: -1, j: -1, d: { sec, p: { id: nuevoId("producto"), nombre: "", detalle: "", descripcion: "", precio_cent: null, estado: "disponible", destacado: false } } }, '[data-p="p.nombre"]');
    },
    "editar-prod": (d) => abrir({ tipo: "prod", i: +d.i, j: +d.j, d: { sec: +d.i, p: clonar(cats()[+d.i].productos[+d.j]) } }),
    "subir-prod": (d) => { if (mover(cats()[+d.s].productos, +d.i, -1)) { marcar(); pintar(); } },
    "bajar-prod": (d) => { if (mover(cats()[+d.s].productos, +d.i, 1)) { marcar(); pintar(); } },
    "ok-prod": () => {
      const { i, j, d: dr } = S.m;
      dr.p.nombre = dr.p.nombre.trim();
      if (!dr.p.nombre) { avisar("Pon un nombre al producto.", true); return; }
      if (j >= 0 && dr.sec === i) cats()[i].productos[j] = dr.p;
      else { if (j >= 0) cats()[i].productos.splice(j, 1); cats()[dr.sec].productos.push(dr.p); }
      if (S.filtro !== "" && j < 0) S.filtro = String(dr.sec);
      cerrarYPintar();
    },
    "dup-prod": () => {
      const { i, j, d: dr } = S.m;
      const copia = clonar(dr.p); copia.id = nuevoId("producto"); copia.nombre += " (copia)";
      cats()[i].productos.splice(j + 1, 0, copia);
      cerrarYPintar(); avisar("Producto duplicado.");
    },
    "borrar-prod": () => {
      const { i, j } = S.m;
      if (!confirm(`¿Eliminar «${cats()[i].productos[j].nombre}»?`)) return;
      cats()[i].productos.splice(j, 1); cerrarYPintar();
    },

    // Preguntas / acompañantes
    "subir-preg": (d) => { if (mover(pregs(), +d.i, -1)) { marcar(); pintar(); } },
    "bajar-preg": (d) => { if (mover(pregs(), +d.i, 1)) { marcar(); pintar(); } },
    "nueva-preg": () => abrir({ tipo: "preg", i: -1, d: { id: nuevoId("pregunta"), pregunta: "", tipo: "una", vacio_texto: "", items: [{ nombre: "", extra_cent: 0 }] } }, '[data-p="pregunta"]'),
    "editar-preg": (d) => abrir({ tipo: "preg", i: +d.i, d: clonar(pregs()[+d.i]) }),
    "nuevo-item": () => { S.m.d.items.push({ nombre: "", extra_cent: 0 }); pintarModal(`[data-p="items.${S.m.d.items.length - 1}.nombre"]`); },
    "subir-item": (d) => { if (mover(S.m.d.items, +d.i, -1)) pintarModal(); },
    "bajar-item": (d) => { if (mover(S.m.d.items, +d.i, 1)) pintarModal(); },
    "borrar-item": (d) => { S.m.d.items.splice(+d.i, 1); pintarModal(); },
    "ok-preg": () => {
      const dr = S.m.d;
      dr.pregunta = dr.pregunta.trim();
      dr.items = dr.items.filter((it) => it.nombre.trim()).map((it) => ({ nombre: it.nombre.trim(), extra_cent: it.extra_cent || 0 }));
      if (!dr.pregunta) { avisar("Escribe la pregunta.", true); pintarModal('[data-p="pregunta"]'); return; }
      if (!dr.items.length) { avisar("Añade al menos una opción.", true); pintarModal(); return; }
      if (S.m.i < 0) pregs().push(dr); else pregs()[S.m.i] = dr;
      cerrarYPintar();
    },
    "borrar-preg": () => {
      const g = pregs()[S.m.i];
      const donde = cats().filter((c) => (c.usa_preguntas || []).includes(g.id)).map((c) => c.nombre);
      if (!confirm(`¿Eliminar la pregunta «${g.pregunta}»?${donde.length ? ` Dejará de preguntarse en: ${donde.join(", ")}.` : ""}`)) return;
      pregs().splice(S.m.i, 1);
      cats().forEach((c) => { c.usa_preguntas = (c.usa_preguntas || []).filter((id) => id !== g.id); });
      cerrarYPintar();
    },

    // Promociones
    "abrir-promo": (d) => { S.openPromo = S.openPromo === +d.i ? -1 : +d.i; pintar(); },
    "subir-promo": (d) => { if (mover(S.c.promociones, +d.i, -1)) { S.openPromo = +d.i - 1; marcar(); pintar(); } },
    "bajar-promo": (d) => { if (mover(S.c.promociones, +d.i, 1)) { S.openPromo = +d.i + 1; marcar(); pintar(); } },
    "nueva-promo": () => { S.c.promociones.push({ id: nuevoId("promo"), activa: true, banner: false, titulo: "Nueva promoción", dias_texto: "", texto: "", destacado: "", dias: [], hora_desde: "", hora_hasta: "", desde: "", hasta: "", enlace: "", enlace_texto: "" }); S.openPromo = S.c.promociones.length - 1; marcar(); pintar(); enfocar(`promociones.${S.openPromo}.titulo`); },
    "dup-promo": (d) => { const c = clonar(S.c.promociones[+d.i]); c.id = nuevoId("promo"); c.titulo += " (copia)"; c.activa = false; S.c.promociones.splice(+d.i + 1, 0, c); S.openPromo = +d.i + 1; marcar(); pintar(); },
    "borrar-promo": (d) => { const p = S.c.promociones[+d.i]; if (!confirm(`¿Eliminar la promoción «${p.titulo}»? Si solo quieres quitarla un tiempo, mejor desmarca «Activa».`)) return; S.c.promociones.splice(+d.i, 1); S.openPromo = -1; marcar(); pintar(); },

    // Horario
    "nuevo-tramo": (d) => { (S.c.horario.semana[d.d] ||= []).push(["13:00", "01:00"]); marcar(); pintar(); },
    "quitar-tramo": (d) => { S.c.horario.semana[d.d].splice(+d.k, 1); marcar(); pintar(); },
    "nueva-exc": () => { const hoy = new Date().toISOString().slice(0, 10); S.c.horario.excepciones.push({ desde: hoy, hasta: hoy, cerrado: true, tramos: [], motivo: "" }); marcar(); pintar(); },
    "borrar-exc": (d) => { S.c.horario.excepciones.splice(+d.i, 1); marcar(); pintar(); },
    "tramo-exc": (d) => { (S.c.horario.excepciones[+d.i].tramos ||= []).push(["13:00", "01:00"]); marcar(); pintar(); },

    guardar: guardar,
    salir: async () => {
      if (S.dirty && !confirm("Hay cambios sin publicar. ¿Salir igualmente?")) return;
      S.dirty = false;
      try { await api("/api/logout", { method: "POST", body: "{}" }); } catch (e) { /* da igual */ }
      vistaEntrada();
    },
  };

  function enfocar(p) {
    const el = document.querySelector(`[data-p="${CSS.escape(p)}"]`);
    if (el) { el.focus(); el.select && el.select(); }
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]");
    if (!b || b.tagName === "INPUT") return;
    const f = ACCIONES[b.dataset.a];
    if (f) f(b.dataset, b);
  });

  // Filtros de la lista de productos (no tocan los datos)
  document.addEventListener("input", (e) => {
    const f = e.target.closest("[data-filtro]");
    if (!f) return;
    if (f.dataset.filtro === "sec") S.filtro = f.value; else S.busca = f.value;
    const l = $("#lista-prod");
    if (l) l.innerHTML = listaProductos();
  });

  async function guardar() {
    if (S.guardando) return;
    if (!S.dirty) { avisar("No hay cambios que publicar."); return; }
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
    S.c.preguntas = S.c.preguntas || [];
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
