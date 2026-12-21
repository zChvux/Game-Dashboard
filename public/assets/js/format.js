const formatters = {};
export function fmt(n, d = 0) {
  if (n == null || !Number.isFinite(n)) return "–";
  return (formatters[d] ||= new Intl.NumberFormat("vi-VN", { maximumFractionDigits: d })).format(n);
}

// Nhãn trục: 12.500 -> 12,5k
export function fmtCompact(n) {
  const a = Math.abs(n);
  if (a >= 1e9) return fmt(n / 1e9, 1) + " tỷ";
  if (a >= 1e6) return fmt(n / 1e6, 1) + " tr";
  if (a >= 1e4) return fmt(n / 1e3, 0) + "k";
  return fmt(n, a < 10 && n % 1 ? 1 : 0);
}

export const fmtPct = (n, d = 1) => (n == null || !Number.isFinite(n) ? "–" : fmt(n, d) + "%");

export function fmtDuration(sec) {
  if (sec == null || !Number.isFinite(sec)) return "–";
  sec = Math.round(sec);
  const m = Math.floor(sec / 60);
  if (m >= 60) return `${Math.floor(m / 60)}g ${m % 60}p`;
  return m ? `${m}p ${String(sec % 60).padStart(2, "0")}s` : `${sec}s`;
}

export function fmtDay(iso) {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

export function fmtDayLong(iso) {
  return new Date(iso + "T00:00:00").toLocaleDateString("vi-VN", {
    weekday: "long", day: "2-digit", month: "2-digit", year: "numeric",
  });
}

// % thay đổi so với kỳ trước; null nếu kỳ trước bằng 0 (không so sánh được)
export function pctChange(cur, prev) {
  return prev ? ((cur - prev) / prev) * 100 : null;
}

const DEVICES = { mobile: "Điện thoại", tablet: "Máy tính bảng", desktop: "Máy tính", "smart tv": "TV" };
export const deviceName = (k) => DEVICES[String(k).toLowerCase()] || k;
