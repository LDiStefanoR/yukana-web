# Yukana Burger — Web

Web mobile-first (con layout desktop/tablet) para **Yukana Burger** (La Cala del Moral).

## Incluye

- Home, carta digital por categorías, carrito y pedido (WhatsApp o pedido web)
- Panel admin oculto en `/yk-panel` (CRUD de categorías, productos y precios + pedidos web)
- Estética urbana: fondo negro, degradado teal → coral → naranja

## Desarrollo

```bash
npm install
npm run dev -- --hostname 0.0.0.0 --port 3000
```

- Local: http://localhost:3000
- Admin local: http://localhost:3000/yk-panel  
  Contraseña por defecto: `yukana2026` (variable `ADMIN_PASSWORD`)

## Producción

- Repo: https://github.com/LDiStefanoR/yukana-web
- Web: https://yukana-web.vercel.app
- **Admin (oculto):** https://yukana-web.vercel.app/yk-panel

