import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { readMenu, writeMenu } from "@/lib/menu-store";
import type { MenuData } from "@/lib/types";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  return NextResponse.json(await readMenu());
}

export async function PUT(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const menu = (await req.json()) as MenuData;
  if (!menu?.categories || !Array.isArray(menu.categories)) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  menu.categories = menu.categories
    .map((c, i) => ({
      ...c,
      order: typeof c.order === "number" ? c.order : i + 1,
      products: (c.products || []).map((p) => ({
        ...p,
        price: Number(p.price) || 0,
        available: p.available !== false,
      })),
    }))
    .sort((a, b) => a.order - b.order);

  await writeMenu(menu);
  return NextResponse.json({ ok: true, menu });
}
