// Dùng chung cho các function: kiểm tra khóa truy cập, trả JSON, kiểm tra tên hợp lệ
export const UA = "Mozilla/5.0 (compatible; ga-scan/1.0)";
export const NAME_RX = /^[a-z0-9][a-z0-9-]{0,62}$/;

export function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

// Nếu đặt biến môi trường ACCESS_KEY thì mọi request phải gửi header x-key trùng khớp
export function authorized(req) {
  const k = process.env.ACCESS_KEY;
  if (!k) return true;
  return req.headers.get("x-key") === k;
}
