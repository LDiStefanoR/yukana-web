import { readMenu } from "@/lib/menu-store";
import { MenuBoard } from "@/components/MenuBoard";

export default async function CartaPage() {
  const menu = await readMenu();
  return <MenuBoard menu={menu} />;
}
