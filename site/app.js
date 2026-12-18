/* Yukana Burger · web
   Horario en vivo («abierto ahora»), cuándo toca cada promoción, pestañas de la carta, el pedido
   para recoger y la reserva de mesa. No guarda nada ni pone cookies: lo que se rellena sale por
   WhatsApp desde el móvil del cliente. Los datos (horario, promociones, WhatsApp) vienen de
   data/contenido.json, incrustados en la página (#yk-datos). */
(() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const euros = (n) => n.toFixed(2).replace(".", ",") + " €";

  let DATOS = { wa: "34682938845", horario: { semana: {}, excepciones: [] }, promos: [] };
  try {
    DATOS = Object.assign(DATOS, JSON.parse($("#yk-datos").textContent));
  } catch (e) { /* se queda con lo básico */ }
  const WA = DATOS.wa;
  const H = DATOS.horario;

  // ── Fechas y horario (hora de España) ──
  const CLAVES = ["dom", "lun", "mar", "mie", "jue", "vie", "sab"];
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const minutos = (hhmm) => { const p = String(hhmm).split(":"); return Number(p[0]) * 60 + Number(p[1]); };
  const sinCero = (hhmm) => String(hhmm).replace(/^0(\d)/, "$1");
  const hora = (m) => { m %= 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
  const fechaLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  function ahora() {
    const p = {};
    try {
      new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
        .formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; });
    } catch (e) {
      const d = new Date();
      return { iso: fechaLocal(d), dia: d.getDay(), min: d.getHours() * 60 + d.getMinutes() };
    }
    const iso = `${p.year}-${p.month}-${p.day}`;
    return { iso, dia: new Date(iso + "T12:00:00Z").getUTCDay(), min: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  }
  const masDias = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diaDe = (iso) => new Date(iso + "T12:00:00Z").getUTCDay();
  const especialDe = (iso) => (H.excepciones || []).find((e) => e.desde <= iso && iso <= e.hasta) || null;
  function tramosDe(iso) {
    const e = especialDe(iso);
    if (e) return e.cerrado ? [] : (e.tramos || []);
    return (H.semana || {})[CLAVES[diaDe(iso)]] || [];
  }
  const hayHorario = () => Object.values(H.semana || {}).some((t) => t && t.length);
  const cuando = (i, dia) => (i === 0 ? "hoy" : i === 1 ? "mañana" : `el ${DIAS[dia]}`);

  function estadoAbierto(hoy) {
    const m = hoy.min;
    const deHoy = tramosDe(hoy.iso);
    for (const t of deHoy) {
      const a = minutos(t[0]), b = minutos(t[1]);
      if (m >= a && m < (b <= a ? 1440 : b)) return { abierto: true, texto: `Abierto ahora · hasta las ${sinCero(t[1])}`.replace("las 1:", "la 1:") };
    }
    for (const t of tramosDe(masDias(hoy.iso, -1))) { // lo de ayer que cierra de madrugada
      if (minutos(t[1]) <= minutos(t[0]) && m < minutos(t[1])) return { abierto: true, texto: `Abierto ahora · hasta las ${sinCero(t[1])}`.replace("las 1:", "la 1:") };
    }
    for (const t of deHoy) if (minutos(t[0]) > m) return { abierto: false, texto: `Cerrado · abrimos hoy a las ${sinCero(t[0])}` };
    for (let n = 1; n <= 14; n++) {
      const iso = masDias(hoy.iso, n), tr = tramosDe(iso);
      if (tr.length) return { abierto: false, texto: `Cerrado · abrimos ${cuando(n, diaDe(iso))} a las ${sinCero(tr[0][0])}` };
    }
    return { abierto: false, texto: "Cerrado" };
  }

  function pintarEstado() {
    const caja = $("[data-estado]");
    if (!caja || !hayHorario()) return;
    const hoy = ahora();
    const e = estadoAbierto(hoy);
    caja.classList.toggle("abierto", e.abierto);
    $("[data-estado-texto]").textContent = e.texto;
    $$("[data-horario] [data-dias]").forEach((fila) => fila.classList.toggle("hoy", fila.dataset.dias.split(",").includes(String(hoy.dia))));
    // Días especiales ya pasados
    const pasados = $$(".c-especial[data-hasta]");
    pasados.forEach((li) => { li.hidden = li.dataset.hasta < hoy.iso; });
    const ul = $("[data-especiales]");
    if (ul) ul.hidden = !$$("li", ul).some((li) => !li.hidden);
  }

  // ── Promociones: vigencia y «cuándo toca» ──
  function pintarPromos() {
    const hoy = ahora();
    const vigente = (x) => (!x.desde || x.desde <= hoy.iso) && (!x.hasta || hoy.iso <= x.hasta);
    let visibles = 0;
    $$("[data-promo-id]").forEach((art) => {
      const p = DATOS.promos.find((x) => x.id === art.dataset.promoId);
      const ok = !p || vigente(p);
      art.hidden = !ok;
      if (ok) visibles++;
      const txt = $("[data-promo]", art);
      if (!txt || !p || !p.dias.length || !p.hora_desde) return;
      const a = minutos(p.hora_desde);
      let b = minutos(p.hora_hasta);
      if (b <= a) b += 1440;
      if (p.dias.includes(hoy.dia) && hoy.min >= a && hoy.min < b) { txt.textContent = `¡Ahora mismo! Hasta las ${sinCero(p.hora_hasta)}.`; return; }
      for (let i = 0; i < 8; i++) {
        const dia = (hoy.dia + i) % 7;
        if (p.dias.includes(dia) && (i > 0 || hoy.min < a)) { txt.textContent = `La próxima: ${cuando(i, dia)} a las ${sinCero(p.hora_desde)}.`; return; }
      }
    });
    const seccion = $("#promo");
    if (seccion) seccion.hidden = visibles === 0;
    $$("[data-nav-promo]").forEach((a) => { a.hidden = visibles === 0; });
    const banner = $("[data-banner]");
    if (banner) banner.hidden = !vigente({ desde: banner.dataset.desde || "", hasta: banner.dataset.hasta || "" });
  }

  // ── Enlaces de WhatsApp con su mensaje ──
  const enlaceWa = (texto) => `https://wa.me/${WA}?text=${encodeURIComponent(texto)}`;
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-wa]");
    if (a) a.href = enlaceWa(a.dataset.wa);
  });

  // ── Pestañas que siguen al scroll ──
  const pestanas = $$(".pestanas a");
  if ("IntersectionObserver" in window && pestanas.length) {
    const io = new IntersectionObserver((entradas) => {
      entradas.forEach((en) => {
        if (!en.isIntersecting) return;
        pestanas.forEach((a) => a.classList.toggle("activa", a.getAttribute("href") === "#" + en.target.id));
        const activa = pestanas.find((a) => a.classList.contains("activa"));
        const barra = activa && activa.parentElement; // solo se mueve la barra, nunca la página
        if (barra) barra.scrollTo({ left: activa.offsetLeft - (barra.clientWidth - activa.offsetWidth) / 2, behavior: "smooth" });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$(".grupo").forEach((g) => io.observe(g));
  }

  // ── Aviso flotante ──
  let temporizador;
  function avisar(texto) {
    const t = $("[data-toast]"); t.textContent = texto; t.classList.add("visible");
    clearTimeout(temporizador); temporizador = setTimeout(() => t.classList.remove("visible"), 1800);
  }

  // ── Pedido ──
  const pedido = []; // { clave, nombre, detalle, precio, cantidad }
  function anadir(nombre, detalle, precio) {
    const clave = nombre + "|" + detalle;
    const linea = pedido.find((l) => l.clave === clave);
    if (linea) linea.cantidad++; else pedido.push({ clave, nombre, detalle, precio, cantidad: 1 });
    pintarPedido();
    avisar(`Añadido: ${nombre}`);
    $$("[data-contador]").forEach((c) => { c.classList.remove("salta"); void c.offsetWidth; c.classList.add("salta"); });
  }
  function pintarPedido() {
    const n = pedido.reduce((s, l) => s + l.cantidad, 0);
    const total = pedido.reduce((s, l) => s + l.cantidad * l.precio, 0);
    $$("[data-contador]").forEach((c) => { c.textContent = n; c.hidden = n === 0; });
    $("[data-vacio]").hidden = n > 0;
    $("[data-total-fila]").hidden = n === 0;
    $("[data-datos]").hidden = n === 0;
    $("[data-vaciar]").hidden = n === 0;
    $("[data-enviar-pedido]").hidden = n === 0;
    $("[data-total]").textContent = euros(total);
    const ul = $("[data-lineas]"); ul.textContent = "";
    pedido.forEach((l, i) => {
      const li = document.createElement("li");
      li.innerHTML = `<b></b><div class="cantidad"><button type="button" aria-label="Quitar uno">−</button><span></span><button type="button" aria-label="Añadir otro">+</button></div><small></small>`;
      li.querySelector("b").textContent = l.nombre;
      li.querySelector("small").textContent = [l.detalle, euros(l.precio * l.cantidad)].filter(Boolean).join(" · ");
      li.querySelector("span").textContent = l.cantidad;
      const [menos, mas] = li.querySelectorAll("button");
      menos.onclick = () => { l.cantidad--; if (!l.cantidad) pedido.splice(i, 1); pintarPedido(); };
      mas.onclick = () => { l.cantidad++; pintarPedido(); };
      ul.appendChild(li);
    });
  }

  // Botones «+» de la carta
  // Las preguntas de cada sección (carne, acompañamiento, extras, «¿quieres quitar algo?»…) vienen del panel.
  const dlgOpc = $("[data-opciones]"), formOpc = $("[data-form-opciones]"), campos = $("[data-opciones-campos]");
  let platoAbierto = null;
  const PREG = DATOS.preguntas || {};
  function construirPreguntas(ids) {
    campos.textContent = "";
    ids.forEach((id, n) => {
      const g = PREG[id];
      if (!g) return;
      const fs = document.createElement("fieldset");
      const lg = document.createElement("legend");
      lg.textContent = g.pregunta;
      fs.appendChild(lg);
      const una = g.tipo !== "varias";
      const nombre = `p${n}`;
      const fila = (valor, texto, extra, marcado) => {
        const lab = document.createElement("label");
        lab.className = "opcion";
        const inp = document.createElement("input");
        inp.type = una ? "radio" : "checkbox";
        inp.name = nombre; inp.value = valor; inp.dataset.extra = String((extra || 0) / 100);
        inp.checked = !!marcado;
        const sp = document.createElement("span");
        sp.textContent = texto;
        if (extra) { const sm = document.createElement("small"); sm.textContent = ` +${euros(extra / 100)}`; sp.appendChild(sm); }
        lab.append(inp, sp);
        fs.appendChild(lab);
      };
      if (una && g.vacio_texto) fila("", g.vacio_texto, 0, true);
      g.items.forEach((it, i) => fila(it.nombre, it.nombre, it.extra_cent, una && !g.vacio_texto && i === 0));
      campos.appendChild(fs);
    });
  }
  function precioOpciones() {
    const base = parseFloat(platoAbierto.dataset.precio);
    const extra = $$("input:checked", formOpc).reduce((s, i) => s + parseFloat(i.dataset.extra || 0), 0);
    return base + extra;
  }
  formOpc.addEventListener("change", () => { $("[data-opciones-precio]").textContent = euros(precioOpciones()); });
  $$(".plato .mas").forEach((b) => b.addEventListener("click", () => {
    const plato = b.closest(".plato");
    if (!plato.dataset.precio) return;
    b.classList.remove("hecho"); void b.offsetWidth; b.classList.add("hecho");
    const ids = (plato.dataset.preguntas || "").split(",").filter((id) => PREG[id]);
    if (!ids.length || typeof dlgOpc.showModal !== "function") { anadir(plato.dataset.nombre, "", parseFloat(plato.dataset.precio)); return; }
    platoAbierto = plato;
    construirPreguntas(ids);
    $("[data-opciones-tipo]").textContent = plato.dataset.seccion || "Tu pedido";
    $("[data-opciones-nombre]").textContent = plato.dataset.nombre;
    $("[data-opciones-precio]").textContent = euros(precioOpciones());
    dlgOpc.returnValue = ""; // si se cierra con Esc no se añade nada
    dlgOpc.showModal();
  }));
  dlgOpc.addEventListener("close", () => {
    if (dlgOpc.returnValue !== "ok" || !platoAbierto) return;
    const detalle = $$("input:checked", formOpc).filter((i) => i.value).map((i) => i.value).join(", ");
    anadir(platoAbierto.dataset.nombre, detalle, precioOpciones());
    platoAbierto = null;
  });

  // Abrir y enviar el pedido
  const dlgPed = $("[data-pedido]");
  $$("[data-abrir-pedido]").forEach((b) => b.addEventListener("click", () => {
    rellenarHoras($("[data-horas-recogida]"), new Date(), 30, 15);
    if (typeof dlgPed.showModal === "function") dlgPed.showModal();
  }));
  $("[data-vaciar]").addEventListener("click", () => { pedido.length = 0; pintarPedido(); });
  $("[data-enviar-pedido]").addEventListener("click", () => {
    const f = $("[data-form-pedido]");
    const lineas = pedido.map((l) => `${l.cantidad} × ${l.nombre}${l.detalle ? ` (${l.detalle})` : ""} — ${euros(l.precio * l.cantidad)}`);
    const total = pedido.reduce((s, l) => s + l.cantidad * l.precio, 0);
    const sel = f.hora.selectedOptions[0];
    const partes = ["¡Hola, Yukana! Os hago un pedido para recoger:", "", ...lineas, "", `Total: ${euros(total)}`];
    if (f.nombre.value.trim()) partes.push(`A nombre de: ${f.nombre.value.trim()}`);
    if (sel) partes.push(`Recogida: ${sel.textContent}`);
    if (f.nota.value.trim()) partes.push(`Nota: ${f.nota.value.trim()}`);
    window.open(enlaceWa(partes.join("\n")), "_blank", "noopener");
  });

  // ── Franjas horarias según el horario ──
  const tramosFecha = (d) => tramosDe(fechaLocal(d)).map(([x, y]) => {
    const a = minutos(x), b = minutos(y);
    return [a, b <= a ? b + 1440 : b];
  });
  // Opciones de «hoy a las 21:15», «mañana a las 13:30»… solo dentro del horario.
  function franjas(desde, margen, paso, cuantas = 40) {
    const salida = [];
    const base = new Date(desde); base.setSeconds(0, 0);
    const inicio = base.getHours() * 60 + base.getMinutes() + margen;
    for (let i = 0; i < 7 && salida.length < cuantas; i++) {
      const fecha = new Date(base); fecha.setDate(base.getDate() + i);
      const dia = fecha.getDay();
      for (const [a, b] of tramosFecha(fecha)) {
        for (let m = a; m <= b - paso; m += paso) {
          if (i === 0 && m < inicio) continue;
          salida.push({ i, dia, m, texto: `${cuando(i, dia)} a las ${hora(m)}${m >= 1440 ? " (madrugada)" : ""}` });
          if (salida.length >= cuantas) break;
        }
      }
    }
    return salida;
  }
  function rellenarHoras(select, desde, margen, paso) {
    select.textContent = "";
    franjas(desde, margen, paso).forEach((f) => select.add(new Option(f.texto.charAt(0).toUpperCase() + f.texto.slice(1), `${f.i}|${f.m}`)));
  }

  // ── Reserva de mesa ──
  const formRes = $("[data-reserva]");
  if (formRes) {
    const selDia = $("[data-dias-reserva]"), selHora = $("[data-horas-reserva]");
    const hoy = new Date();
    for (let i = 0; i < 21; i++) {
      const d = new Date(hoy); d.setDate(hoy.getDate() + i);
      if (!tramosFecha(d).length) continue;
      const texto = i === 0 ? "Hoy" : i === 1 ? "Mañana" : `${DIAS[d.getDay()].charAt(0).toUpperCase() + DIAS[d.getDay()].slice(1)} ${d.getDate()}/${d.getMonth() + 1}`;
      selDia.add(new Option(texto, fechaLocal(d)));
    }
    const pintarHorasReserva = () => {
      const d = new Date(selDia.value + "T12:00:00");
      const esHoy = selDia.selectedIndex === 0 && selDia.options[0] && selDia.options[0].textContent === "Hoy";
      const ahoraD = new Date(), minAhora = ahoraD.getHours() * 60 + ahoraD.getMinutes() + 30;
      selHora.textContent = "";
      for (const [a, b] of tramosFecha(d)) for (let m = a; m <= b - 60; m += 30) {
        if (esHoy && m < minAhora) continue;
        selHora.add(new Option(hora(m), hora(m)));
      }
      if (!selHora.options.length) selHora.add(new Option("Elige otro día", ""));
    };
    selDia.addEventListener("change", pintarHorasReserva);
    pintarHorasReserva();
    formRes.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!selHora.value) { selHora.focus(); return; }
      const texto = `¡Hola, Yukana! Quería reservar mesa:\n\nNombre: ${formRes.nombre.value.trim()}\nPersonas: ${formRes.personas.value}\nDía: ${selDia.selectedOptions[0].textContent}\nHora: ${selHora.value}\n\n¿Me confirmáis? ¡Gracias!`;
      window.open(enlaceWa(texto), "_blank", "noopener");
    });
  }

  // ── Acceso oculto: mantener pulsado el logo 3 segundos abre el login (/app) ──
  const logo = $("[data-logo]");
  if (logo) {
    let reloj = null, abierto = false, x0 = 0, y0 = 0;
    const parar = () => { clearTimeout(reloj); reloj = null; };
    logo.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      abierto = false; x0 = e.clientX; y0 = e.clientY;
      parar();
      reloj = setTimeout(() => { abierto = true; location.href = "/app"; }, 3000);
    });
    logo.addEventListener("pointermove", (e) => { if (reloj && Math.hypot(e.clientX - x0, e.clientY - y0) > 12) parar(); });
    ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => logo.addEventListener(ev, parar));
    logo.addEventListener("contextmenu", (e) => e.preventDefault()); // en el móvil, la pulsación larga no abre el menú de imagen
    logo.addEventListener("click", (e) => { if (abierto) e.preventDefault(); });
  }

  $$("[data-anio]").forEach((s) => (s.textContent = new Date().getFullYear()));
  pintarEstado(); pintarPromos(); pintarPedido();
  setInterval(() => { pintarEstado(); pintarPromos(); }, 60000);
})();
