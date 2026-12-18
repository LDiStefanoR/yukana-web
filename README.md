# Yukana Burger · web

La web de Yukana Burger (carta, promociones, pedido por WhatsApp, reserva de mesa) con un **panel de administración propio** para cambiar secciones, productos, precios, promociones, horario y contacto sin tocar código.

- Web pública: https://yukana.es
- Panel (oculto): https://yukana.es/app, o mantener pulsado el logo de la web durante 3 segundos.
- El panel tiene cinco pestañas: Secciones, Productos, Acompañantes (preguntas que se hacen al pedir: carne, extras, «¿quieres quitar algo?»…), Promociones y Horario y datos.

## Cómo está hecha

- Diseño y página de la web anterior (grafiti, pared de ladrillo, colores rosa/turquesa/naranja), sin frameworks.
- **Todo el contenido vive en un único archivo: `data/contenido.json`** (carta, promociones, horario, contacto).
- La página se genera con ese archivo (`lib/render.js` + `site/index.template.html`), así carga rápido y Google ve la carta completa.
- El panel (`site/app/`) edita ese archivo a través de `api/` (login con contraseña, sesión firmada de 12 h).

```
data/contenido.json     ← el contenido (lo que edita el panel)
site/                   ← plantilla, estilos, JS y panel
lib/ api/               ← pintado de la página, login y guardado
scripts/build.js        ← build de Vercel (genera dist/)
server.js               ← servidor local
```

## En local

Requisitos: Node 20 o superior. No hay dependencias que instalar.

```bash
copy .env.example .env.local      # y pon tu ADMIN_PASSWORD y ADMIN_SECRET
npm run dev                       # http://localhost:3000   ·   panel: /app
```

En local el panel guarda directamente en `data/contenido.json`; la web local se repinta en cada recarga.

## Lo mismo en local, en GitHub y en internet

- **Panel en producción** → «Guardar y publicar» crea un commit en `main` con el nuevo `data/contenido.json`; Vercel despliega solo (1–2 min).
- **Para traerlo a tu ordenador**: `npm run sync` (hace `git pull`).
- **Cambios hechos en local**: `git add -A && git commit -m "…" && git push`; Vercel despliega solo.

## Variables de entorno (Vercel → Settings → Environment Variables)

| Variable | Para qué |
| --- | --- |
| `ADMIN_PASSWORD` | Contraseña del panel |
| `ADMIN_SECRET` | Firma de la sesión (cadena larga aleatoria, mín. 16) |
| `GITHUB_TOKEN` | Permite al panel guardar commits en este repositorio |
| `GITHUB_REPO` / `GITHUB_BRANCH` | `LDiStefanoR/yukana-web` / `main` |

La contraseña se cambia desde el panel (pestaña **Ayuda**, pide la actual y la nueva). Se guarda en `data/acceso.json` cifrada con scrypt y con `ADMIN_SECRET` como clave extra, así que no sirve de nada sin ese secreto. Si se olvida, borra `data/acceso.json` del repositorio y vuelve a valer `ADMIN_PASSWORD` de Vercel. Local y producción usan el mismo `ADMIN_SECRET`, así que la contraseña cambiada vale en los dos (tras `npm run sync`).

## Qué se puede editar en el panel

- **Carta**: secciones (nombre, color, nota, orden, mostrar/ocultar, tarjeta «propón tu plato») y productos (nombre, detalle, descripción, precio, destacado, nuevo, agotado, «desde», etiqueta). Un producto sin precio y con etiqueta (p. ej. «Próximamente») se ve pero no se puede pedir.
- **Promociones**: crear, editar, pausar, duplicar y borrar; con días y horas (la web avisa «¡ahora mismo!» o «la próxima: …»), fechas de vigencia, sello destacado, botón con enlace y banner superior opcional.
- **Horario y datos**: horario semanal (tramos, cierres de madrugada), días especiales (vacaciones), teléfono/WhatsApp (recibe los pedidos), dirección y redes.

Las secciones ocultas se conservan: las **bebidas** están ocultas hasta que se pongan sus precios reales.

## Copia de la versión anterior

La versión en Next.js (carta, pedido web y panel de la etapa anterior) está guardada en la rama `backup/nextjs-version`.
