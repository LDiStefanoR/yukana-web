"use client";

import { useMemo, useState } from "react";
import type { MenuData, Product } from "@/lib/types";
import { formatPrice } from "@/lib/format";
import { useCart } from "./CartProvider";

export function MenuBoard({ menu }: { menu: MenuData }) {
  const categories = useMemo(
    () => [...menu.categories].sort((a, b) => a.order - b.order),
    [menu.categories],
  );
  const [active, setActive] = useState(categories[0]?.id || "");
  const { addProduct } = useCart();
  const [toast, setToast] = useState<string | null>(null);

  const current = categories.find((c) => c.id === active) || categories[0];

  function onAdd(product: Product) {
    if (!product.available) return;
    addProduct(product);
    setToast(`Añadido: ${product.name}`);
    window.setTimeout(() => setToast(null), 1800);
  }

  return (
    <div className="space-y-4 px-4 py-5 md:px-6 md:py-8 lg:px-8">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-brand-orange">
          Carta de productos
        </p>
        <h1 className="font-display text-4xl text-white md:text-6xl">
          La carta
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-white/65 md:text-base">
          Toca el + para montar tu pedido. Precios con IVA incluido.
        </p>
      </div>

      <div className="lg:grid lg:grid-cols-[220px_1fr] lg:gap-8">
        {/* Mobile chips / desktop sidebar */}
        <aside className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActive(c.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-left text-sm font-semibold lg:w-full lg:rounded-xl lg:px-4 lg:py-2.5 ${
                current?.id === c.id
                  ? "bg-white text-black"
                  : "border border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
              }`}
            >
              {c.name}
            </button>
          ))}
        </aside>

        <section className="space-y-3">
          <h2 className="text-lg font-bold uppercase text-brand-coral md:text-xl">
            {current?.name}
          </h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {current?.products.map((p) => (
              <article key={p.id} className="card-dark flex gap-3 p-3 md:p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold uppercase leading-tight">
                      {p.name}
                    </h3>
                    {p.available ? (
                      <span className="price-pill">{formatPrice(p.price)}</span>
                    ) : (
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/70">
                        {p.badge || "No disponible"}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-white/60">{p.description}</p>
                </div>
                <button
                  type="button"
                  disabled={!p.available}
                  onClick={() => onAdd(p)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-teal text-xl font-bold text-white disabled:opacity-30 md:h-11 md:w-11"
                  aria-label={`Añadir ${p.name}`}
                >
                  +
                </button>
              </article>
            ))}
          </div>
        </section>
      </div>

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black shadow-lg md:bottom-8">
          {toast}
        </div>
      )}
    </div>
  );
}
