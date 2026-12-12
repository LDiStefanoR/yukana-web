import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { readMenu } from "@/lib/menu-store";

export default async function HomePage() {
  const menu = await readMenu();
  const featured =
    menu.categories
      .flatMap((c) => c.products.map((p) => ({ ...p, category: c.name })))
      .find((p) => p.id === "iberica") ||
    menu.categories[0]?.products[0];

  return (
    <div className="space-y-6 px-4 py-6">
      <section className="space-y-3">
        <p className="text-xs uppercase tracking-[0.2em] text-brand-orange">
          Abierto · La Cala del Moral
        </p>
        <h1 className="font-display text-5xl leading-none text-white sm:text-6xl">
          Hamburguesería
          <br />
          <span className="bg-gradient-to-r from-brand-teal via-brand-coral to-brand-orange bg-clip-text text-transparent">
            gourmet
          </span>
        </h1>
        <p className="text-white/70">
          Carne bien marcada, pan brioche y combinaciones que no pasan
          desapercibidas. Smash, gourmet, camperos y papas asás.
        </p>
      </section>

      {featured && (
        <section className="card-dark relative overflow-hidden p-4">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-teal via-brand-coral to-brand-orange" />
          <p className="text-xs uppercase tracking-widest text-brand-orange">
            Destacada
          </p>
          <div className="mt-2 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold uppercase">{featured.name}</h2>
              <p className="mt-1 text-sm text-white/65">{featured.description}</p>
            </div>
            <span className="price-pill">{formatPrice(featured.price)}</span>
          </div>
          <Link
            href="/carta"
            className="btn-gradient mt-4 inline-flex rounded-full px-5 py-2.5 text-sm"
          >
            Ver carta completa
          </Link>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3">
        <Link href="/carta" className="card-dark p-4 transition hover:border-brand-orange/40">
          <p className="text-xs text-brand-orange">Carta</p>
          <p className="mt-1 font-semibold">Monta tu pedido</p>
        </Link>
        <a
          href={`https://wa.me/${menu.whatsapp}`}
          target="_blank"
          rel="noreferrer"
          className="card-dark p-4 transition hover:border-[#25D366]/40"
        >
          <p className="text-xs text-[#25D366]">WhatsApp</p>
          <p className="mt-1 font-semibold">Habla con nosotros</p>
        </a>
      </section>

      <section className="card-dark space-y-2 p-4 text-sm text-white/70">
        <p className="text-xs uppercase tracking-widest text-brand-orange">
          Dónde estamos
        </p>
        <p className="text-base font-semibold text-white">{menu.address}</p>
        <p>Tel. {menu.phone}</p>
      </section>
    </div>
  );
}
