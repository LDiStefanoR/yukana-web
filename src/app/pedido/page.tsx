import { readMenu } from "@/lib/menu-store";
import { OrderPanel } from "@/components/OrderPanel";

export default async function PedidoPage() {
  const menu = await readMenu();
  return <OrderPanel whatsapp={menu.whatsapp} />;
}
