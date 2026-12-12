import { promises as fs } from "fs";
import path from "path";
import type { MenuData } from "./types";
import seed from "../data/menu.json";

const DATA_PATH = path.join(process.cwd(), "src", "data", "menu.json");

export function getSeedMenu(): MenuData {
  return structuredClone(seed) as MenuData;
}

export async function readMenu(): Promise<MenuData> {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    return JSON.parse(raw) as MenuData;
  } catch {
    return getSeedMenu();
  }
}

export async function writeMenu(menu: MenuData): Promise<void> {
  await fs.writeFile(DATA_PATH, JSON.stringify(menu, null, 2), "utf8");
}

export { formatPrice, slugify } from "./format";

