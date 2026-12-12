"use client";

import { useCallback, useEffect, useState } from "react";
import type { Category, MenuData, Product, WebOrder } from "@/lib/types";
import { formatPrice, slugify } from "@/lib/format";


type Tab = "carta" | "pedidos";

export function AdminPanel() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("carta");
  const [menu, setMenu] = useState<MenuData | null>(null);
  const [orders, setOrders] = useState<WebOrder[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [openCategoryId, setOpenCategoryId] = useState<string | null>(null);

  const loadMenu = useCallback(async () => {
    const res = await fetch("/api/admin/menu");
    if (res.status === 401) {
      setAuthed(false);
      return;
    }
    if (!res.ok) return;
    setMenu(await res.json());
    setAuthed(true);
  }, []);

  const loadOrders = useCallback(async () => {
    const res = await fetch("/api/admin/orders");
    if (res.ok) setOrders(await res.json());
  }, []);

  useEffect(() => {
    loadMenu().then(() => loadOrders());
  }, [loadMenu, loadOrders]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      setError("Contraseña incorrecta");
      return;
    }
    setPassword("");
    await loadMenu();
    await loadOrders();
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthed(false);
    setMenu(null);
  }

  async function saveMenu(next: MenuData) {
    setSaving(true);
    setMsg("");
    const res = await fetch("/api/admin/menu", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    setSaving(false);
    if (!res.ok) {
      setMsg("No se pudo guardar");
      return;
    }
    const data = await res.json();
    setMenu(data.menu);
    setMsg("Guardado");
  }

  function updateCategory(id: string, patch: Partial<Category>) {
    if (!menu) return;
    const next = {
      ...menu,
      categories: menu.categories.map((c) =>
        c.id === id ? { ...c, ...patch } : c,
      ),
    };
    setMenu(next);
  }

  function updateProduct(
    categoryId: string,
    productId: string,
    patch: Partial<Product>,
  ) {
    if (!menu) return;
    const next = {
      ...menu,
      categories: menu.categories.map((c) =>
        c.id !== categoryId
          ? c
          : {
              ...c,
              products: c.products.map((p) =>
                p.id === productId ? { ...p, ...patch } : p,
              ),
            },
      ),
    };
    setMenu(next);
  }

  function addCategory() {
    if (!menu) return;
    const name = prompt("Nombre de la categoría");
    if (!name?.trim()) return;
    const id = slugify(name) || `cat-${Date.now()}`;
    const next: MenuData = {
      ...menu,
      categories: [
        ...menu.categories,
        { id, name: name.trim(), order: menu.categories.length + 1, products: [] },
      ],
    };
    setMenu(next);
  }

  function removeCategory(id: string) {
    if (!menu) return;
    if (!confirm("¿Eliminar categoría y sus productos?")) return;
    setMenu({
      ...menu,
      categories: menu.categories.filter((c) => c.id !== id),
    });
    if (openCategoryId === id) setOpenCategoryId(null);
  }

  function addProduct(categoryId: string) {
    if (!menu) return;
    const name = prompt("Nombre del producto");
    if (!name?.trim()) return;
    const id = `${slugify(name)}-${Date.now().toString().slice(-4)}`;
    const product: Product = {
      id,
      name: name.trim(),
      description: "",
      price: 0,
      available: true,
    };
    setMenu({
      ...menu,
      categories: menu.categories.map((c) =>
        c.id === categoryId
          ? { ...c, products: [...c.products, product] }
          : c,
      ),
    });
  }

  function removeProduct(categoryId: string, productId: string) {
    if (!menu) return;
    if (!confirm("¿Eliminar producto?")) return;
    setMenu({
      ...menu,
      categories: menu.categories.map((c) =>
        c.id !== categoryId
          ? c
          : { ...c, products: c.products.filter((p) => p.id !== productId) },
      ),
    });
  }

  async function setOrderStatus(id: string, status: WebOrder["status"]) {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) await loadOrders();
  }

  if (authed === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-white/60">
        Cargando…
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black px-4">
        <form
          onSubmit={login}
          className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-[#111] p-6"
        >
          <h1 className="text-lg font-semibold text-white">Acceso</h1>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 text-white outline-none focus:border-brand-orange"
            placeholder="Contraseña"
            autoFocus
          />
          {error && <p className="text-sm text-brand-coral">{error}</p>}
          <button type="submit" className="btn-gradient w-full rounded-full py-2.5">
            Entrar
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-3xl bg-black px-4 py-6 text-white md:max-w-5xl md:px-6 lg:max-w-6xl lg:px-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 md:mb-8">
        <div>
          <p className="text-xs uppercase tracking-widest text-brand-orange">
            Panel interno
          </p>
          <h1 className="text-2xl font-bold md:text-3xl">Yukana · Admin</h1>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("carta")}
            className={`rounded-full px-3 py-1.5 text-sm ${tab === "carta" ? "bg-white text-black" : "border border-white/20"}`}
          >
            Carta
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("pedidos");
              loadOrders();
            }}
            className={`rounded-full px-3 py-1.5 text-sm ${tab === "pedidos" ? "bg-white text-black" : "border border-white/20"}`}
          >
            Pedidos
          </button>
          <button
            type="button"
            onClick={logout}
            className="rounded-full border border-white/20 px-3 py-1.5 text-sm"
          >
            Salir
          </button>
        </div>
      </div>

      {tab === "carta" && menu && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={addCategory}
              className="rounded-full border border-white/20 px-3 py-1.5 text-sm"
            >
              + Categoría
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveMenu(menu)}
              className="btn-gradient rounded-full px-4 py-1.5 text-sm disabled:opacity-50"
            >
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
            {msg && <span className="self-center text-sm text-white/60">{msg}</span>}
          </div>

          <div className="space-y-2">
            {menu.categories
              .slice()
              .sort((a, b) => a.order - b.order)
              .map((cat) => {
                const open = openCategoryId === cat.id;
                return (
                  <section
                    key={cat.id}
                    className={`card-dark overflow-hidden ${
                      open ? "border-brand-orange/40" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCategoryId(open ? null : cat.id)
                      }
                      className="flex w-full items-center gap-3 px-4 py-3 text-left"
                    >
                      <span
                        className={`text-brand-orange transition ${
                          open ? "rotate-90" : ""
                        }`}
                      >
                        ›
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold uppercase tracking-wide">
                          {cat.name}
                        </span>
                        <span className="text-xs text-white/50">
                          {cat.products.length} producto
                          {cat.products.length === 1 ? "" : "s"} · orden{" "}
                          {cat.order}
                        </span>
                      </span>
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-white/80">
                        {cat.products.length}
                      </span>
                    </button>

                    {open && (
                      <div className="space-y-3 border-t border-white/10 px-4 py-4">
                        <div className="flex flex-wrap items-end gap-2">
                          <label className="min-w-[12rem] flex-1 text-xs text-white/60">
                            Nombre categoría
                            <input
                              value={cat.name}
                              onChange={(e) =>
                                updateCategory(cat.id, {
                                  name: e.target.value,
                                })
                              }
                              className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-2 text-base text-white"
                            />
                          </label>
                          <label className="w-24 text-xs text-white/60">
                            Orden
                            <input
                              type="number"
                              value={cat.order}
                              onChange={(e) =>
                                updateCategory(cat.id, {
                                  order: Number(e.target.value) || 0,
                                })
                              }
                              className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-2 text-white"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => addProduct(cat.id)}
                            className="rounded-lg border border-white/20 px-3 py-2 text-sm"
                          >
                            + Producto
                          </button>
                          <button
                            type="button"
                            onClick={() => removeCategory(cat.id)}
                            className="rounded-lg border border-brand-coral/50 px-3 py-2 text-sm text-brand-coral"
                          >
                            Eliminar
                          </button>
                        </div>

                        <div className="space-y-3">
                          {cat.products.map((p) => (
                            <div
                              key={p.id}
                              className="rounded-xl border border-white/10 bg-black/40 p-3"
                            >
                              <div className="mb-2 flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-semibold uppercase">
                                    {p.name || "Sin nombre"}
                                  </p>
                                  <p className="text-sm text-white/55">
                                    {p.description || "Sin descripción"}
                                  </p>
                                </div>
                                <span className="price-pill shrink-0">
                                  {formatPrice(p.price)}
                                </span>
                              </div>
                              <div className="grid gap-2 sm:grid-cols-2">
                                <label className="text-xs text-white/60">
                                  Nombre
                                  <input
                                    value={p.name}
                                    onChange={(e) =>
                                      updateProduct(cat.id, p.id, {
                                        name: e.target.value,
                                      })
                                    }
                                    className="mt-1 w-full rounded-lg border border-white/15 bg-black px-2 py-2 text-sm text-white"
                                  />
                                </label>
                                <label className="text-xs text-white/60">
                                  Precio (€)
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={p.price}
                                    onChange={(e) =>
                                      updateProduct(cat.id, p.id, {
                                        price: Number(e.target.value) || 0,
                                      })
                                    }
                                    className="mt-1 w-full rounded-lg border border-white/15 bg-black px-2 py-2 text-sm text-white"
                                  />
                                </label>
                              </div>
                              <label className="mt-2 block text-xs text-white/60">
                                Descripción
                                <textarea
                                  value={p.description}
                                  onChange={(e) =>
                                    updateProduct(cat.id, p.id, {
                                      description: e.target.value,
                                    })
                                  }
                                  rows={2}
                                  className="mt-1 w-full rounded-lg border border-white/15 bg-black px-2 py-2 text-sm text-white"
                                />
                              </label>
                              <div className="mt-2 flex flex-wrap items-center gap-3">
                                <label className="flex items-center gap-2 text-sm">
                                  <input
                                    type="checkbox"
                                    checked={p.available}
                                    onChange={(e) =>
                                      updateProduct(cat.id, p.id, {
                                        available: e.target.checked,
                                      })
                                    }
                                  />
                                  Disponible
                                </label>
                                <label className="flex-1 text-xs text-white/60">
                                  Badge
                                  <input
                                    value={p.badge || ""}
                                    onChange={(e) =>
                                      updateProduct(cat.id, p.id, {
                                        badge: e.target.value || undefined,
                                      })
                                    }
                                    className="mt-1 w-full rounded-lg border border-white/15 bg-black px-2 py-1.5 text-sm text-white"
                                    placeholder="Próximamente…"
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() =>
                                    removeProduct(cat.id, p.id)
                                  }
                                  className="text-sm text-brand-coral"
                                >
                                  Eliminar
                                </button>
                              </div>
                            </div>
                          ))}
                          {!cat.products.length && (
                            <p className="text-sm text-white/50">
                              Sin productos. Usa + Producto.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </section>
                );
              })}
          </div>
        </div>
      )}

      {tab === "pedidos" && (
        <div className="grid gap-3 md:grid-cols-2">
          {!orders.length && (
            <p className="text-white/60 md:col-span-2">
              No hay pedidos web todavía.
            </p>
          )}
          {orders.map((o) => (
            <article key={o.id} className="card-dark space-y-2 p-4">

              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{o.name}</p>
                  <p className="text-xs text-white/50">
                    {new Date(o.createdAt).toLocaleString("es-ES")} · {o.id}
                  </p>
                </div>
                <span className="price-pill">{formatPrice(o.total)}</span>
              </div>
              <p className="text-sm text-white/70">Recogida: {o.pickup}</p>
              <ul className="text-sm text-white/80">
                {o.items.map((i) => (
                  <li key={i.key}>
                    {i.qty}× {i.name}
                  </li>
                ))}
              </ul>
              {o.notes && (
                <p className="text-sm text-brand-orange">Notas: {o.notes}</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {(["nuevo", "confirmado", "listo", "cancelado"] as const).map(
                  (s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setOrderStatus(o.id, s)}
                      className={`rounded-full px-3 py-1 text-xs capitalize ${
                        o.status === s
                          ? "bg-white text-black"
                          : "border border-white/20"
                      }`}
                    >
                      {s}
                    </button>
                  ),
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
