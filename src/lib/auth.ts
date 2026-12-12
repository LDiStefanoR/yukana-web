import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";

const COOKIE = "yk_admin";

function secret(): string {
  return process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || "yukana-admin-secret";
}

export function adminPassword(): string {
  return process.env.ADMIN_PASSWORD || "yukana2026";
}

export function signSession(value: string): string {
  const h = createHmac("sha256", secret()).update(value).digest("hex");
  return `${value}.${h}`;
}

export function verifySession(token: string | undefined): boolean {
  if (!token) return false;
  const [value, sig] = token.split(".");
  if (!value || !sig) return false;
  const expected = createHmac("sha256", secret()).update(value).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(sig), Buffer.from(expected)) && value === "ok";
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const jar = await cookies();
  return verifySession(jar.get(COOKIE)?.value);
}

export { COOKIE as ADMIN_COOKIE };
