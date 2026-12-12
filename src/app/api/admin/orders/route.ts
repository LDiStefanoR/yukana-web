import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { readOrders, writeOrders } from "@/lib/orders-store";
import type { WebOrder } from "@/lib/types";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  return NextResponse.json(await readOrders());
}

export async function PATCH(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = (await req.json()) as { id?: string; status?: WebOrder["status"] };
  if (!body.id || !body.status) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const orders = await readOrders();
  const idx = orders.findIndex((o) => o.id === body.id);
  if (idx < 0) {
    return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
  }
  orders[idx] = { ...orders[idx], status: body.status };
  await writeOrders(orders);
  return NextResponse.json({ ok: true, order: orders[idx] });
}
