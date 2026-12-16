# GA Scanner (web) – chạy trên Netlify

Trang web quét các trang giveaway `tên.club/<hậu tố>/` của skin.club. Trình duyệt không tự đọc được các site .club (bị chặn đọc chéo trang),
nên việc quét do 3 Netlify Function làm thay:

- `/api/scan`    – kiểm tra một lô domain với một hậu tố, trả về tiêu đề, giờ kết thúc, số vé
- `/api/domains` – lấy domain trên IP qua API 2ip.io (dự phòng: tra ngược IP HackerTarget)
- `/api/dns`     – kiểm tra domain có tồn tại (DNS)

Cấu trúc: `public/index.html` (giao diện), `netlify/functions/*.mjs`, `netlify/lib/common.mjs`, `netlify.toml`.

## Cách đưa lên Netlify

**Cách 1 – qua GitHub (khuyên dùng)**
1. Tạo một repo GitHub (nên để Private) và đẩy toàn bộ thư mục này lên.
2. Netlify → Add new site → Import an existing project → chọn repo. Netlify tự đọc `netlify.toml`, không cần build command.
3. Site configuration → Environment variables, thêm:
   - `TWOIP_TOKEN` = token API 2ip.io của bạn
   - `ACCESS_KEY`  = một chuỗi bí mật tự đặt (rất nên đặt, xem lưu ý bên dưới)
4. Deploys → Trigger deploy (để biến môi trường có hiệu lực).
5. Mở trang → Cài đặt → nhập đúng `ACCESS_KEY` → Lưu.

**Cách 2 – dòng lệnh**
```
npm i -g netlify-cli
netlify login
netlify deploy --prod     (chạy trong thư mục này; đặt biến môi trường như bước 3 trên trang Netlify)
```
Kéo-thả thư mục lên Netlify Drop có thể không chạy được Function, nên dùng Cách 1 hoặc 2.

## Lưu ý
- Hãy đặt `ACCESS_KEY`: nếu không, ai biết địa chỉ trang đều dùng được proxy quét của bạn và tiêu hao lượt Function / lượt 2ip.
- Không đưa token vào repo hay vào `index.html`; chỉ đặt ở biến môi trường Netlify.
- Danh sách domain bạn thêm/xóa lưu trong trình duyệt (localStorage), riêng từng máy/trình duyệt.
- Function chạy tối đa ~10 giây mỗi lần, nên trang quét theo lô 12 domain và tự thử lại khi lỗi mạng.
- Gói miễn phí của Netlify có giới hạn số lượt gọi Function mỗi tháng. Một lần quét 107 domain với 1 hậu tố ≈ 9 lượt.
