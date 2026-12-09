import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

// One shared password, set as DASHBOARD_PASSWORD (Vercel env var). Unset = nobody gets in.
// The cookie is "<expiry>.<signature>", signed with the password, so changing it logs everyone out.
const COOKIE = "flippt_session";
const DAYS = 30;

const password = () => process.env.DASHBOARD_PASSWORD || null;
const sign = (key: string, text: string) => createHmac("sha256", key).update(text).digest("hex");
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(sign("cmp", a)), Buffer.from(sign("cmp", b)));

export const loginConfigured = () => password() !== null;

export async function isLoggedIn(): Promise<boolean> {
  const value = (await cookies()).get(COOKIE)?.value;
  const pw = password();
  if (!pw || !value) return false;
  const [exp, sig] = value.split(".");
  return !!sig && same(sig, sign(pw, `session:${exp}`)) && Number(exp) > Date.now();
}

/** Server actions only: sets the session cookie if the password is right. */
export async function logIn(attempt: string): Promise<boolean> {
  const pw = password();
  if (!pw || !same(attempt, pw)) {
    await new Promise((r) => setTimeout(r, 1000)); // slow down guessing
    return false;
  }
  const exp = String(Date.now() + DAYS * 864e5);
  (await cookies()).set(COOKIE, `${exp}.${sign(pw, `session:${exp}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DAYS * 86400,
  });
  return true;
}

export async function logOut() {
  (await cookies()).delete(COOKIE);
}
