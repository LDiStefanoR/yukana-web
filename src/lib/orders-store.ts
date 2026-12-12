import { promises as fs } from "fs";
import path from "path";
import type { CartItem, WebOrder } from "./types";

export type { WebOrder };

const ORDERS_PATH = path.join(process.cwd(), "src", "data", "orders.json");

export async function readOrders(): Promise<WebOrder[]> {
  try {
    const raw = await fs.readFile(ORDERS_PATH, "utf8");
    return JSON.parse(raw) as WebOrder[];
  } catch {
    return [];
  }
}

export async function writeOrders(orders: WebOrder[]): Promise<void> {
  await fs.writeFile(ORDERS_PATH, JSON.stringify(orders, null, 2), "utf8");
}

export async function addOrder(
  input: Omit<WebOrder, "id" | "createdAt" | "status" | "channel">,
): Promise<WebOrder> {
  const orders = await readOrders();
  const order: WebOrder = {
    ...input,
    id: `yk-${Date.now()}`,
    createdAt: new Date().toISOString(),
    status: "nuevo",
    channel: "web",
  };
  orders.unshift(order);
  await writeOrders(orders.slice(0, 200));
  return order;
}
