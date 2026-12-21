// Dữ liệu mẫu (số bịa ra, chỉ để xem giao diện). Trả về đúng định dạng của hợp đồng API,
// nên đi qua cùng bộ chuẩn hóa như dữ liệu thật.
const D0 = Date.UTC(2026, 8, 1) / 86400000;

function hash(n) {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
const rnd = (day, salt) => hash(day * 131 + salt);
const pad = (n) => String(n).padStart(2, "0");

function daily(n) {
  const rows = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const idx = Math.floor(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) / 86400000);
    const weekend = dt.getDay() === 0 || dt.getDay() === 6;
    const growth = Math.min(2.2, 1 + Math.max(0, idx - D0) / 160);
    const active = Math.round(110 * growth * (weekend ? 1.28 : 1) * (0.88 + 0.24 * rnd(idx, 1)) * (1 + 0.12 * Math.sin(idx / 6)));
    rows.push({
      date: `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`,
      activeUsers: active,
      newUsers: Math.round(active * (0.16 + 0.1 * rnd(idx, 2))),
      engagementSeconds: Math.round(active * (380 + 170 * rnd(idx, 3))),
      sessions: Math.round(active * (1.5 + 0.6 * rnd(idx, 4))),
    });
  }
  return { rows };
}

const WIN_RATE = [92, 88, 81, 74, 58, 63, 41, 47, 34, 29];

function levels(days) {
  const scale = days / 28;
  return {
    rows: WIN_RATE.map((wr, i) => {
      const players = Math.round(480 * scale * Math.pow(0.84, i));
      const starts = Math.round(players * (1.45 + 0.08 * i));
      const wins = Math.round((starts * wr) / 100);
      return {
        level: `level_${i + 1}`,
        players,
        starts,
        wins,
        losses: starts - wins,
        avgDurationSec: 38 + i * 17 + (i % 3) * 9,
      };
    }),
  };
}

function split(total, parts) {
  return parts.map(([name, share]) => [name, Math.round(total * share)]);
}

export function mock(key, days) {
  const scale = days / 28;
  switch (key) {
    case "daily":
      return daily(days);
    case "levels":
      return levels(days);
    case "failReasons": {
      const losses = levels(days).rows.reduce((a, r) => a + r.losses, 0);
      return { rows: split(losses, [["enemy", 0.52], ["fall", 0.27], ["timeout", 0.14], ["trap", 0.07]]).map(([reason, count]) => ({ reason, count })) };
    }
    case "devices":
      return { rows: split(620 * scale, [["mobile", 0.86], ["tablet", 0.11], ["desktop", 0.03]]).map(([name, users]) => ({ name, users })) };
    case "countries":
      return {
        rows: split(620 * scale, [["Vietnam", 0.74], ["Thailand", 0.09], ["Japan", 0.05], ["Indonesia", 0.04], ["Philippines", 0.03], ["Malaysia", 0.02], ["Singapore", 0.02], ["United States", 0.01]]).map(([name, users]) => ({ name, users })),
      };
    case "retention":
      return { d1: 41.6, d7: 18.2, d30: 6.7, installs: Math.round(900 * scale) };
    default:
      throw new Error("Không có dữ liệu mẫu cho " + key);
  }
}
