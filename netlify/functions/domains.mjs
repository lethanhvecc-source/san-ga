import { json, authorized, UA } from "../lib/common.mjs";

const IP_RX = /^\d{1,3}(\.\d{1,3}){3}$/;

function collect(text, set) {
  for (const m of text.toLowerCase().matchAll(/[a-z0-9][a-z0-9-]*\.club\b/g)) {
    let n = m[0].replace(/\.club$/, "");
    if (n.startsWith("www.")) n = n.slice(4);
    if (n && n !== "skin") set.add(n);
  }
}

export default async (req) => {
  if (!authorized(req)) return json({ error: "unauthorized" }, 401);
  const ip = new URL(req.url).searchParams.get("ip") || "";
  if (!IP_RX.test(ip)) return json({ error: "bad ip" }, 400);

  const found = new Set();
  const notes = [];
  let apiCalls = 0;
  const tok = process.env.TWOIP_TOKEN;

  // Nguồn chính: API 2ip.io "Hosted domains" (token đặt trong biến môi trường TWOIP_TOKEN, không lộ ra trình duyệt)
  if (tok) {
    try {
      let pages = 1;
      for (let pg = 1; pg <= pages && pg <= 20; pg++) {
        const r = await fetch(`https://api.2ip.io/domains/${ip}?page=${pg}&token=${encodeURIComponent(tok)}`, {
          signal: AbortSignal.timeout(8000),
        });
        apiCalls++;
        if (!r.ok) { notes.push(`2ip.io lỗi HTTP ${r.status} (kiểm tra token)`); break; }
        const j = await r.json();
        collect((j.domains || []).join("\n"), found);
        pages = (j.pagination && j.pagination.total_pages) || 1;
      }
      if (found.size) notes.push(`2ip.io: ${found.size} domain`);
    } catch (e) {
      notes.push("2ip.io không gọi được: " + e.message);
    }
  } else {
    notes.push("Chưa đặt biến môi trường TWOIP_TOKEN");
  }

  // Dự phòng: tra ngược IP của HackerTarget
  if (found.size === 0) {
    try {
      const r = await fetch(`https://api.hackertarget.com/reverseiplookup/?q=${ip}`, {
        headers: { "user-agent": UA }, signal: AbortSignal.timeout(8000),
      });
      collect(await r.text(), found);
      notes.push(`Tra ngược IP: ${found.size} domain`);
    } catch (e) {
      notes.push("Tra ngược IP lỗi: " + e.message);
    }
  }
  return json({ domains: [...found].sort(), notes, apiCalls });
};

export const config = { path: "/api/domains" };
