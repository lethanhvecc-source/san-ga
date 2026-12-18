// /api/domains?ip=72.61.191.240
// Nguồn theo thứ tự: HOSTVN Reverse IP (miễn phí, không cần token) -> 2ip.io (cần TWOIP_TOKEN) -> HackerTarget.
// Trả về { domains:[tên không có đuôi .club], notes:[...], apiCalls:<số lượt 2ip đã dùng> }
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) GAScanner/1.0";
const IP_RX = /^\d{1,3}(\.\d{1,3}){3}$/;
const NAME_RX = /^[a-z0-9][a-z0-9-]{0,62}$/;

const json = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

function clubNames(list) {
  const out = new Set();
  for (const d of list) {
    const m = /^([a-z0-9-]+)\.club$/i.exec(String(d).trim());
    if (m && NAME_RX.test(m[1].toLowerCase())) out.add(m[1].toLowerCase());
  }
  return out;
}

async function fromHostvn(ip) {
  const r = await fetch("https://tools.hostvn.net/reverse-ip", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": UA, referer: "https://tools.hostvn.net/reverse-ip", origin: "https://tools.hostvn.net" },
    body: "ip=" + encodeURIComponent(ip),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const html = await r.text();
  const found = [...html.matchAll(/\b([a-z0-9-]+\.[a-z0-9.-]+)(?=\s*<\/)/gi)].map((m) => m[1]);
  const all = new Set(found);
  const total = (/(\d+)\s*tên miền/i.exec(html) || [])[1];
  if (!all.size) throw new Error("không đọc được bảng kết quả");
  return { names: clubNames(all), total: total ? +total : all.size };
}

async function from2ip(ip, token) {
  const names = new Set(); let calls = 0, page = 1, pages = 1;
  while (page <= pages && page <= 20) {
    const r = await fetch(`https://api.2ip.io/domains/${ip}?page=${page}&token=${encodeURIComponent(token)}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) });
    calls++;
    if (!r.ok) {
      let msg = ""; try { msg = (await r.json()).message || ""; } catch {}
      if (r.status === 401 && /limit/i.test(msg)) throw Object.assign(new Error("hết lượt, xem 2ip.io/api-billing"), { calls });
      throw Object.assign(new Error("HTTP " + r.status + " (kiểm tra token)"), { calls });
    }
    const j = await r.json();
    pages = j.pagination?.total_pages || 1;
    for (const n of clubNames(j.domains || [])) names.add(n);
    page++;
    if (page <= pages) await new Promise((s) => setTimeout(s, 350));
  }
  return { names, calls };
}

async function fromHackerTarget(ip) {
  const r = await fetch("https://api.hackertarget.com/reverseiplookup/?q=" + ip, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) });
  const t = await r.text();
  if (!r.ok || /^error|API count exceeded/i.test(t)) throw new Error(t.slice(0, 80) || "HTTP " + r.status);
  return clubNames(t.split(/\s+/));
}

export default async (req) => {
  const key = process.env.ACCESS_KEY;
  if (key && req.headers.get("x-key") !== key) return json({ error: "unauthorized" }, 401);
  const ip = new URL(req.url).searchParams.get("ip") || "72.61.191.240";
  if (!IP_RX.test(ip)) return json({ error: "ip không hợp lệ" }, 400);

  const names = new Set(); const notes = []; let apiCalls = 0;

  try {
    const h = await fromHostvn(ip);
    h.names.forEach((n) => names.add(n));
    notes.push(`HOSTVN Reverse IP: ${h.total} tên miền trên IP, ${h.names.size} domain .club`);
  } catch (e) { notes.push("HOSTVN lỗi: " + e.message); }

  const token = process.env.TWOIP_TOKEN;
  if (token) {
    try {
      const r = await from2ip(ip, token);
      apiCalls += r.calls; r.names.forEach((n) => names.add(n));
      notes.push(`2ip.io: ${r.names.size} domain .club`);
    } catch (e) { apiCalls += e.calls || 0; notes.push("2ip.io " + e.message); }
  }

  if (names.size < 10) {
    try {
      const h = await fromHackerTarget(ip);
      h.forEach((n) => names.add(n));
      notes.push(`HackerTarget: ${h.size} domain .club`);
    } catch (e) { notes.push("HackerTarget lỗi: " + e.message); }
  }

  return json({ domains: [...names].sort(), notes, apiCalls });
};
export const config = { path: "/api/domains" };
