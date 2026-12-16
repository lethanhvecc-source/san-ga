import { json, authorized, UA, NAME_RX } from "../lib/common.mjs";

const SFX_RX = /^[a-z0-9]{1,16}$/;

function decodeEntities(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

// Đọc giờ kết thúc + số vé từ HTML trang GA
export function parseInfo(html) {
  const out = { end: null, approx: false, tickets: null };
  // Mẫu mới: data-countdown-short="2026-12-31T23:58:00+00:00" (đã có múi giờ)
  let m = html.match(/data-countdown(?:-short)?="(\d{4}-\d{2}-\d{2}T[^"]+)"/);
  if (m) {
    const t = Date.parse(m[1]);
    if (!isNaN(t)) out.end = t;
  }
  // Mẫu cũ: data-giveaway-complete-date="02.12.2026" + time="23:59" (không rõ múi giờ, giả định UTC)
  if (out.end == null) {
    const d = html.match(/data-giveaway-complete-date="(\d{1,2})\.(\d{1,2})\.(\d{4})"/);
    const tm = html.match(/data-giveaway-complete-time="(\d{1,2}):(\d{2})/);
    if (d && tm) {
      out.end = Date.UTC(+d[3], +d[2] - 1, +d[1], +tm[1], +tm[2]);
      out.approx = true;
    }
  }
  const v = html.match(/club-metadata__value[^>]*>\s*(\d[\d.,]*)\s*\/\s*(\d[\d.,]*)\s*</);
  if (v) out.tickets = v[1] + " / " + v[2];
  return out;
}

async function checkOne(name, sfx) {
  const url = `https://${name}.club/${sfx}/`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, {
        headers: { "user-agent": UA },
        redirect: "follow",
        signal: AbortSignal.timeout(attempt === 0 ? 5000 : 2500),
      });
      if (r.status !== 200) {
        if (r.status >= 500 || r.status === 429) continue; // lỗi tạm thời -> thử lại
        return { name, ok: false }; // 404... = không có GA
      }
      const html = (await r.text()).slice(0, 800000);
      const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = m ? decodeEntities(m[1].replace(/\s+/g, " ").trim()) : "";
      if (!title || /^application placeholder$/i.test(title)) return { name, ok: false };
      return { name, ok: true, url, title, ...parseInfo(html) };
    } catch (e) {
      /* lỗi mạng/timeout -> thử lại */
    }
  }
  return { name, ok: false, error: true };
}

export default async (req) => {
  if (!authorized(req)) return json({ error: "unauthorized" }, 401);
  const u = new URL(req.url);
  const sfx = (u.searchParams.get("sfx") || "").toLowerCase();
  if (!SFX_RX.test(sfx)) return json({ error: "bad suffix" }, 400);
  const names = (u.searchParams.get("names") || "")
    .toLowerCase().split(",").map((s) => s.trim()).filter((n) => NAME_RX.test(n)).slice(0, 15);
  const res = await Promise.all(names.map((n) => checkOne(n, sfx)));
  return json({
    now: Date.now(),
    sfx,
    checked: names.length,
    results: res.filter((r) => r.ok),
    errors: res.filter((r) => r.error).map((r) => r.name),
  });
};

export const config = { path: "/api/scan" };
