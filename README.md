# Game Analytics Dashboard

Dashboard thống kê người chơi cho đồ án game: 5 trang (Tổng quan, Người chơi, Màn chơi, Thiết bị & quốc gia, Kết nối dữ liệu), giao diện sáng/tối, dùng được trên điện thoại. Là **web tĩnh** (HTML/CSS/JS thuần, không cần build), lấy dữ liệu từ API của bên giữ dữ liệu Firebase.

```
game-dashboard/
├─ public/                  <- toàn bộ website, thư mục này được deploy
│  ├─ index.html, players.html, levels.html, audience.html, settings.html
│  └─ assets/ (css, js, favicon)
├─ docs/API.md              <- định dạng dữ liệu, gửi cho bên giữ dữ liệu
├─ .github/workflows/pages.yml   (GitHub Pages)
├─ netlify.toml                  (Netlify)
└─ firebase.json                 (Firebase Hosting)
```

## 1. Chạy thử trên máy

Trang dùng ES module nên **không mở bằng cách bấm đúp file**. Chạy một máy chủ web trong thư mục `public`:

    cd public
    jwebserver            # có sẵn trong JDK 18 trở lên, mở http://localhost:8000
    # hoặc: python -m http.server 8000
    # hoặc: VS Code, cài Live Server rồi "Go Live"

Chưa có API thì dashboard chạy bằng **dữ liệu mẫu** (có khung cảnh báo cam ở đầu trang).

## 2. Kết nối dữ liệu thật

1. Gửi `docs/API.md` cho người giữ dữ liệu Firebase, nhờ họ cung cấp các endpoint theo mô tả (hoặc cho bạn biết định dạng họ có).
2. Mở trang **Kết nối dữ liệu**, dán địa chỉ API, bấm **Lưu và dùng**, rồi **Chạy kiểm tra**. Mục nào ✗ thì xem thông báo bên cạnh.
3. Khi chạy ổn, đặt cố định cho mọi người xem: sửa `API_BASE` (và `GAME_NAME`) trong `public/assets/js/config.js`.

Định dạng của họ lệch với tài liệu thì sửa `public/assets/js/api.js` (xem cuối `docs/API.md`). Bước 2 chỉ lưu địa chỉ trong trình duyệt của bạn, không ảnh hưởng người khác.

## 3. Deploy (chọn một)

**GitHub Pages**
1. Đẩy thư mục này lên một repo GitHub (nhánh `main`).
2. Repo → Settings → Pages → Source: **GitHub Actions**.
3. Mỗi lần push, workflow `pages.yml` tự deploy. Địa chỉ dạng `https://<tên>.github.io/<repo>/`.

**Netlify**: vào https://app.netlify.com/drop rồi kéo thả thư mục `public`. Hoặc nối repo, Netlify tự đọc `netlify.toml`.

**Firebase Hosting** (cùng hệ Firebase với game)
    npm install -g firebase-tools
    firebase login
    firebase use --add        # chọn project
    firebase deploy --only hosting

Mọi đường dẫn trong trang đều là đường dẫn tương đối nên chạy được cả khi nằm trong thư mục con như GitHub Pages.

## 4. Lưu ý quan trọng

- **Ai có link là xem được dữ liệu.** Nếu số liệu người chơi cần riêng tư, bật bảo vệ ở nơi host (ví dụ mật khẩu trang của Netlify) hoặc bắt API kiểm tra quyền. Không đặt khóa bí mật trong `config.js`.
- **CORS:** API phải cho phép địa chỉ web dashboard (xem `docs/API.md`).
- Dữ liệu được lưu tạm 5 phút trong trình duyệt; nút **Làm mới** xóa bộ nhớ tạm và tải lại.
- Biểu đồ "giữ chân người chơi" cần endpoint `/retention` (tùy chọn). Thiếu thì chỉ thẻ đó báo trống.

## 5. Tùy biến nhanh

| Muốn đổi | Sửa ở |
|---|---|
| Tên game, tên ứng dụng, khoảng ngày | `public/assets/js/config.js` |
| Màu biểu đồ | `--s1`, `--s2` trong `public/assets/css/app.css` (giữ độ tương phản, chỉ dùng 2 màu) |
| Thêm trang | Tạo `xxx.html` (sao từ `levels.html`), `assets/js/pages/xxx.js`, thêm vào `NAV` trong `assets/js/ui.js` |
| Thêm biểu đồ | Dùng `lineChart`, `barChart`, `hBars` trong `assets/js/charts.js` |
