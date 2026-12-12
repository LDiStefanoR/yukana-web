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
    <div className="space-y-6 px-4 py-6 md:px-6 md:py-10 lg:px-8 lg:py-12">
      <section className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="space-y-4">
          <p className="text-xs uppercase tracking-[0.2em] text-brand-orange md:text-sm">
            Abierto · La Cala del Moral
          </p>
          <h1 className="font-display text-5xl leading-none text-white sm:text-6xl md:text-7xl lg:text-8xl">
            Hamburguesería
            <br />
            <span className="bg-gradient-to-r from-brand-teal via-brand-coral to-brand-orange bg-clip-text text-transparent">
              gourmet
            </span>
          </h1>
          <p className="max-w-xl text-white/70 md:text-lg">
            Carne bien marcada, pan brioche y combinaciones que no pasan
            desapercibidas. Smash, gourmet, camperos y papas asás.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/carta"
              className="btn-gradient inline-flex rounded-full px-6 py-3 text-sm md:text-base"
            >
              Ver carta
            </Link>
            <a
              href={`https://wa.me/${menu.whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex rounded-full border border-white/25 px-6 py-3 text-sm font-semibold md:text-base"
            >
              WhatsApp
            </a>
          </div>
        </div>

        {featured && (
          <section className="card-dark relative overflow-hidden p-5 md:p-8">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-teal via-brand-coral to-brand-orange" />
            <p className="text-xs uppercase tracking-widest text-brand-orange">
              Destacada
            </p>
            <div className="mt-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold uppercase md:text-3xl">
                  {featured.name}
                </h2>
                <p className="mt-2 text-sm text-white/65 md:text-base">
                  {featured.description}
                </p>
              </div>
              <span className="price-pill">{formatPrice(featured.price)}</span>
            </div>
            <Link
              href="/carta"
              className="btn-gradient mt-6 inline-flex rounded-full px-5 py-2.5 text-sm"
            >
              Pedir ahora
            </Link>
          </section>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <Link
          href="/carta"
          className="card-dark p-4 transition hover:border-brand-orange/40 md:p-6"
        >
          <p className="text-xs text-brand-orange">Carta</p>
          <p className="mt-1 font-semibold md:text-lg">Monta tu pedido</p>
        </Link>
        <a
          href={`https://wa.me/${menu.whatsapp}`}
          target="_blank"
          rel="noreferrer"
          className="card-dark p-4 transition hover:border-[#25D366]/40 md:p-6"
        >
          <p className="text-xs text-[#25D366]">WhatsApp</p>
          <p className="mt-1 font-semibold md:text-lg">Habla con nosotros</p>
        </a>
        <section className="card-dark col-span-2 space-y-2 p-4 text-sm text-white/70 md:col-span-1 md:p-6">
          <p className="text-xs uppercase tracking-widest text-brand-orange">
            Dónde estamos
          </p>
          <p className="text-base font-semibold text-white">{menu.address}</p>
          <p>Tel. {menu.phone}</p>
        </section>
      </section>
    </div>
  );
}
