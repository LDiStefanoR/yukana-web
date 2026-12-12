"use client";

import { useMemo, useState } from "react";
import { formatPrice } from "@/lib/format";
import { useCart } from "./CartProvider";

export function OrderPanel({ whatsapp }: { whatsapp: string }) {
  const { items, total, setQty, clear } = useCart();
  const [name, setName] = useState("");
  const [pickup, setPickup] = useState("Hoy lo antes posible");
  const [notes, setNotes] = useState("");
  const [mode, setMode] = useState<"whatsapp" | "web">("whatsapp");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState("");

  const slots = useMemo(() => {
    const base = ["Hoy lo antes posible"];
    const now = new Date();
    for (let i = 1; i <= 8; i++) {
      const d = new Date(now.getTime() + i * 30 * 60 * 1000);
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      base.push(`Hoy a las ${hh}:${mm}`);
    }
    return base;
  }, []);

  function buildMessage() {
    const lines = [
      `Pedido Yukana — ${name || "Cliente"}`,
      `Recogida: ${pickup}`,
      "",
      ...items.map(
        (i) =>
          `• ${i.qty}x ${i.name}${i.note ? ` (${i.note})` : ""} — ${formatPrice(i.unitPrice * i.qty)}`,
      ),
      "",
      `TOTAL: ${formatPrice(total)}`,
    ];
    if (notes.trim()) lines.push("", `Notas: ${notes.trim()}`);
    return lines.join("\n");
  }

  function sendWhatsApp() {
    if (!items.length || !name.trim()) {
      setError("Indica tu nombre y añade productos");
      return;
    }
    setError("");
    const url = `https://wa.me/${whatsapp}?text=${encodeURIComponent(buildMessage())}`;
    window.open(url, "_blank");
  }

  async function sendWeb() {
    if (!items.length || !name.trim()) {
      setError("Indica tu nombre y añade productos");
      return;
    }
    setError("");
    setSending(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          pickup,
          notes,
          items,
          total,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al enviar");
      setDone(data.order?.id || "ok");
      clear();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo enviar el pedido");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="px-4 py-5 md:px-6 md:py-8 lg:px-8">
      <div className="mb-6">
        <p className="text-xs uppercase tracking-[0.2em] text-brand-orange">
          Tu pedido
        </p>
        <h1 className="font-display text-4xl text-white md:text-6xl">
          Todo junto
        </h1>
        <p className="mt-1 text-sm text-white/65 md:text-base">
          Elige WhatsApp o pedido por la web. Sin apps ni comisiones.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
        <div className="space-y-4">
          {done && (
            <div className="card-dark border border-brand-teal/40 p-4 text-sm">
              <p className="font-semibold text-white">Pedido recibido</p>
              <p className="mt-1 text-white/70">
                Referencia <span className="text-brand-orange">{done}</span>. Te
                confirmaremos en cuanto lo veamos.
              </p>
              <button
                type="button"
                className="mt-3 text-sm underline"
                onClick={() => setDone(null)}
              >
                Hacer otro pedido
              </button>
            </div>
          )}

          {!items.length && !done ? (
            <div className="card-dark p-4 text-white/70">
              Todavía no hay nada. Ve a la carta y añade productos con el +.
            </div>
          ) : items.length > 0 ? (
            <div className="card-dark divide-y divide-white/10 p-2">
              {items.map((i) => (
                <div key={i.key} className="flex items-center gap-3 px-2 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold uppercase">{i.name}</p>
                    <p className="text-sm text-white/60">
                      {formatPrice(i.unitPrice)} c/u
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="h-8 w-8 rounded-full border border-white/20"
                      onClick={() => setQty(i.key, i.qty - 1)}
                    >
                      −
                    </button>
                    <span className="w-5 text-center">{i.qty}</span>
                    <button
                      type="button"
                      className="h-8 w-8 rounded-full border border-white/20"
                      onClick={() => setQty(i.key, i.qty + 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between px-2 py-3">
                <span className="font-bold">TOTAL</span>
                <span className="bg-gradient-to-r from-brand-teal to-brand-orange bg-clip-text text-xl font-extrabold text-transparent">
                  {formatPrice(total)}
                </span>
              </div>
            </div>
          ) : null}
        </div>

        {!done && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode("whatsapp")}
                className={`flex-1 rounded-full px-3 py-2 text-sm font-semibold ${
                  mode === "whatsapp"
                    ? "bg-[#25D366] text-black"
                    : "border border-white/20 text-white/80"
                }`}
              >
                WhatsApp
              </button>
              <button
                type="button"
                onClick={() => setMode("web")}
                className={`flex-1 rounded-full px-3 py-2 text-sm font-semibold ${
                  mode === "web"
                    ? "bg-white text-black"
                    : "border border-white/20 text-white/80"
                }`}
              >
                Pedido web
              </button>
            </div>

            <div className="card-dark space-y-3 p-4">
              <label className="block text-sm">
                Nombre
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2.5 outline-none focus:border-brand-orange"
                  placeholder="Tu nombre"
                />
              </label>
              <label className="block text-sm">
                Recoger a las
                <select
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2.5 outline-none focus:border-brand-orange"
                >
                  {slots.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                Algo que debamos saber
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2.5 outline-none focus:border-brand-orange"
                  placeholder="Sin cebolla, alergias..."
                />
              </label>
            </div>

            {error && <p className="text-sm text-brand-coral">{error}</p>}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={clear}
                className="rounded-full border border-white/25 px-4 py-3 text-sm font-semibold"
              >
                Vaciar
              </button>
              {mode === "whatsapp" ? (
                <button
                  type="button"
                  disabled={!items.length}
                  onClick={sendWhatsApp}
                  className="flex-1 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-black disabled:opacity-40"
                >
                  Pedir por WhatsApp
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!items.length || sending}
                  onClick={sendWeb}
                  className="btn-gradient flex-1 rounded-full px-4 py-3 text-sm disabled:opacity-40"
                >
                  {sending ? "Enviando…" : "Enviar pedido web"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
