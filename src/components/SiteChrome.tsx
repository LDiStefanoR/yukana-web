"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartProvider";

const WA = "https://wa.me/34682938845";

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const { count } = useCart();
  const pathname = usePathname();
  if (pathname?.startsWith("/yk-panel")) {
    return <>{children}</>;
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-lg flex-col pb-24 md:max-w-3xl md:pb-8 lg:max-w-6xl">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/85 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6 lg:px-8">
          <Link
            href="/"
            className="font-display text-lg tracking-wide text-white md:text-2xl"
          >
            Yukana <span className="text-brand-orange">Burger</span>
          </Link>

          {/* Desktop / tablet horizontal nav */}
          <nav className="hidden items-center gap-1 md:flex">
            <NavItem href="/" label="Inicio" active={pathname === "/"} />
            <NavItem href="/carta" label="Carta" active={pathname === "/carta"} />
            <NavItem
              href="/pedido"
              label={count ? `Pedido (${count})` : "Pedido"}
              active={pathname === "/pedido"}
            />
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={WA}
              target="_blank"
              rel="noreferrer"
              className="flex h-10 items-center justify-center rounded-full bg-[#25D366] px-3 text-sm font-bold text-black md:px-4"
              aria-label="WhatsApp"
            >
              <span className="md:hidden">WA</span>
              <span className="hidden md:inline">WhatsApp</span>
            </a>
            <Link
              href="/pedido"
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/5 md:w-auto md:gap-2 md:px-4"
              aria-label="Pedido"
            >
              <span>🛒</span>
              <span className="hidden text-sm font-medium md:inline">
                {count ? `${count} en pedido` : "Carrito"}
              </span>
              {count > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-coral px-1 text-[11px] font-bold text-white md:static md:ml-1">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      {/* Mobile bottom nav only */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-black/90 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around px-2 py-2">
          <NavItem href="/" label="Inicio" active={pathname === "/"} />
          <NavItem href="/carta" label="Carta" active={pathname === "/carta"} />
          <NavItem
            href="/pedido"
            label={count ? `Pedido (${count})` : "Pedido"}
            active={pathname === "/pedido"}
          />
        </div>
      </nav>
    </div>
  );
}

function NavItem({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`rounded-full px-4 py-2 text-sm font-medium transition ${
        active ? "bg-white text-black" : "text-white/70 hover:bg-white/10 hover:text-white"
      }`}
    >
      {label}
    </Link>
  );
}
