import { promises as dns } from "node:dns";
import { json, authorized, NAME_RX } from "../lib/common.mjs";

async function exists(name) {
  for (let a = 0; a < 2; a++) {
    try {
      await Promise.race([
        dns.lookup(`${name}.club`),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 3500)),
      ]);
      return true;
    } catch (e) {
      if (e && e.code === "ENOTFOUND") return false;
    }
  }
  return false;
}

export default async (req) => {
  if (!authorized(req)) return json({ error: "unauthorized" }, 401);
  const names = (new URL(req.url).searchParams.get("names") || "")
    .toLowerCase().split(",").map((s) => s.trim()).filter((n) => NAME_RX.test(n)).slice(0, 30);
  const res = await Promise.all(names.map(async (n) => ({ name: n, ok: await exists(n) })));
  return json({ results: res });
};

export const config = { path: "/api/dns" };
