// Cấu hình chung. Đây là file DUY NHẤT bạn thường phải sửa khi deploy.
export const CONFIG = {
  APP_NAME: "Game Analytics",
  GAME_NAME: "Tên game của bạn",

  // Địa chỉ API do bên giữ dữ liệu Firebase cung cấp, ví dụ "https://api.example.com/v1".
  // Để trống "" => dashboard chạy bằng DỮ LIỆU MẪU (có banner cảnh báo).
  // Cũng có thể đặt ngay trên giao diện ở trang "Kết nối dữ liệu".
  API_BASE: "",

  // Đường dẫn từng loại dữ liệu, nối vào sau API_BASE. Đổi nếu API bên kia đặt tên khác.
  ENDPOINTS: {
    daily: "/daily",
    devices: "/devices",
    countries: "/countries",
    levels: "/levels",
    failReasons: "/fail-reasons",
    retention: "/retention", // tùy chọn
  },

  // Tên tham số số ngày trong URL: GET /daily?days=28
  QUERY_DAYS: "days",

  // Header gửi kèm mỗi yêu cầu, ví dụ { "X-Api-Key": "..." }.
  // LƯU Ý: mọi thứ trong file này đều hiện công khai với người xem trang, không phải bí mật.
  HEADERS: {},

  RANGES: [7, 14, 28, 90],
  DEFAULT_DAYS: 28,
  CACHE_SECONDS: 300,
  TIMEOUT_MS: 15000,
};
