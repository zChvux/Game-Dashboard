# Hợp đồng dữ liệu (gửi file này cho bên giữ dữ liệu Firebase)

Dashboard là web tĩnh, chạy hoàn toàn trên trình duyệt người xem. Nó gọi API bằng `GET`, nhận JSON.

## Quy ước chung

- Mọi endpoint nhận tham số `?days=N` (N = 7, 14, 28 hoặc 90) và trả dữ liệu của N ngày gần nhất tính đến hôm nay.
- Phản hồi là JSON: hoặc `{ "rows": [ ... ] }`, hoặc mảng thuần `[ ... ]` (riêng `/retention` là một object).
- Số có thể gửi dạng số hoặc chuỗi số (`"155"`).
- **CORS:** API phải trả header `Access-Control-Allow-Origin` cho địa chỉ web dashboard. Nếu thiếu, trình duyệt chặn và dashboard báo "Không kết nối được tới API".
- Web dashboard chạy HTTPS thì API cũng phải là HTTPS (trình duyệt chặn nội dung hỗn hợp).
- Nếu cần khóa, nhận qua header (đặt trong `HEADERS` ở `public/assets/js/config.js`). Khóa đó sẽ hiện công khai với người xem trang, nên đừng đặt khóa có quyền ghi hay quyền rộng.

## Các endpoint

### `GET /daily?days=56` (bắt buộc)
Mỗi ngày một dòng. Dashboard xin gấp đôi số ngày đang xem để so sánh với kỳ trước. Ngày thiếu được tính là 0.

| Trường | Ý nghĩa |
|---|---|
| `date` | `2026-12-01` (nhận cả `20261201`) |
| `activeUsers` | Người chơi hoạt động trong ngày |
| `newUsers` | Người chơi mới trong ngày |
| `engagementSeconds` | Tổng thời gian chơi (giây) của mọi người chơi trong ngày |
| `sessions` | Số phiên (tùy chọn) |

```json
{ "rows": [ { "date": "2026-12-01", "activeUsers": 128, "newUsers": 24, "engagementSeconds": 61440, "sessions": 210 } ] }
```

### `GET /devices?days=28` (bắt buộc)
```json
{ "rows": [ { "name": "mobile", "users": 155 }, { "name": "tablet", "users": 28 } ] }
```

### `GET /countries?days=28` (bắt buộc)
```json
{ "rows": [ { "name": "Vietnam", "users": 146 }, { "name": "Thailand", "users": 21 } ] }
```

### `GET /levels?days=28` (bắt buộc)
Mỗi màn một dòng, cộng dồn trong N ngày.

| Trường | Ý nghĩa |
|---|---|
| `level` | Tên màn |
| `players` | Số người chơi đã bắt đầu màn này |
| `starts` | Số lượt bắt đầu (tùy chọn) |
| `wins`, `losses` | Số lượt thắng, thua |
| `avgDurationSec` | Thời gian trung bình một lượt (giây) |

```json
{ "rows": [ { "level": "level_1", "players": 100, "starts": 160, "wins": 120, "losses": 40, "avgDurationSec": 48 } ] }
```

### `GET /fail-reasons?days=28` (bắt buộc)
```json
{ "rows": [ { "reason": "enemy", "count": 112 }, { "reason": "fall", "count": 61 } ] }
```

### `GET /retention?days=28` (tùy chọn)
Phần trăm người chơi quay lại sau 1, 7, 30 ngày. Thiếu endpoint này thì thẻ "Giữ chân người chơi" báo chưa có dữ liệu, các thẻ khác vẫn chạy.
```json
{ "d1": 41.6, "d7": 18.2, "d30": 6.7, "installs": 900 }
```

## Nếu API của họ có tên trường hoặc cấu trúc khác

Không cần bắt họ đổi. Mở `public/assets/js/api.js`: mỗi loại dữ liệu có một hàm chuẩn hóa, và danh sách tên trường được chấp nhận nằm ở các lời gọi `pick(row, [...])`. Thêm tên trường của họ vào danh sách là xong. Đường dẫn endpoint đổi trong `ENDPOINTS` ở `config.js`.

Trang **Kết nối dữ liệu** của dashboard có nút "Chạy kiểm tra" để gọi thử từng endpoint và báo cái nào chưa đạt.
