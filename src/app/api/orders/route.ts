import { NextResponse } from "next/server";
import { addOrder } from "@/lib/orders-store";
import type { CartItem } from "@/lib/types";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    name?: string;
    pickup?: string;
    notes?: string;
    items?: CartItem[];
    total?: number;
  } | null;

  if (!body?.items?.length || !body.name?.trim()) {
    return NextResponse.json(
      { error: "Nombre y productos son obligatorios" },
      { status: 400 },
    );
  }

  const total =
    typeof body.total === "number"
      ? body.total
      : body.items.reduce((n, i) => n + i.qty * i.unitPrice, 0);

  const order = await addOrder({
    name: body.name.trim(),
    pickup: body.pickup?.trim() || "Hoy lo antes posible",
    notes: body.notes?.trim() || "",
    items: body.items,
    total,
  });

  return NextResponse.json({ ok: true, order });
}
