// Lớp nối dữ liệu. Nếu API bên kia trả định dạng khác hợp đồng (docs/API.md),
// chỉ cần sửa các hàm chuẩn hóa (normalize…) và danh sách tên trường (pick) trong file này.
import { CONFIG } from "./config.js";
import { mock } from "./mock.js";

const LS_BASE = "ga.apiBase";

export class ApiError extends Error {}

export function getApiBase() {
  try {
    const v = localStorage.getItem(LS_BASE);
    if (v) return v.trim();
  } catch { /* trình duyệt chặn storage */ }
  return (CONFIG.API_BASE || "").trim();
}
export function setApiBase(value) {
  try {
    if (value) localStorage.setItem(LS_BASE, value.trim());
    else localStorage.removeItem(LS_BASE);
  } catch { /* bỏ qua */ }
  clearCache();
}
export const isDemo = () => !getApiBase();

// ---------- Tải và lưu tạm ----------
const cache = new Map();
const listeners = new Set();
let lastFetched = null;

export const clearCache = () => cache.clear();
export const lastUpdated = () => lastFetched;
export const onFetch = (cb) => listeners.add(cb);

async function live(key, days) {
  const url = new URL(getApiBase().replace(/\/+$/, "") + CONFIG.ENDPOINTS[key], location.href);
  url.searchParams.set(CONFIG.QUERY_DAYS, days);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), CONFIG.TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: { Accept: "application/json", ...CONFIG.HEADERS }, signal: ctrl.signal });
    if (!res.ok) throw new ApiError(`API trả lỗi ${res.status} ở ${CONFIG.ENDPOINTS[key]}`);
    try {
      return await res.json();
    } catch {
      throw new ApiError(`Phản hồi của ${CONFIG.ENDPOINTS[key]} không phải JSON`);
    }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e.name === "AbortError") throw new ApiError(`Hết thời gian chờ ${CONFIG.ENDPOINTS[key]}`);
    throw new ApiError("Không kết nối được tới API (kiểm tra địa chỉ, mạng hoặc CORS)");
  } finally {
    clearTimeout(timer);
  }
}

async function demo(key, days) {
  await new Promise((r) => setTimeout(r, 180));
  return mock(key, days);
}

const raw = (key, days) => (isDemo() ? demo(key, days) : live(key, days));

function request(key, days) {
  const ck = `${key}:${days}`;
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.t < CONFIG.CACHE_SECONDS * 1000) return hit.promise;
  const promise = raw(key, days).then((p) => {
    lastFetched = new Date();
    listeners.forEach((cb) => cb());
    return p;
  });
  cache.set(ck, { t: Date.now(), promise });
  promise.catch(() => cache.delete(ck));
  return promise;
}

// ---------- Chuẩn hóa ----------
const rowsOf = (p) => (Array.isArray(p) ? p : Array.isArray(p?.rows) ? p.rows : Array.isArray(p?.data) ? p.data : []);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const pick = (row, keys, fallback) => {
  for (const k of keys) if (row?.[k] != null) return row[k];
  return fallback;
};
const sumBy = (rows, key) => rows.reduce((a, r) => a + r[key], 0);

function isoDate(v) {
  const s = String(v ?? "");
  return /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : s.slice(0, 10);
}
const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Trả về { current, previous }: hai kỳ liền kề, mỗi kỳ đủ `days` ngày (ngày thiếu = 0).
export async function getDaily(days) {
  const payload = await request("daily", days * 2);
  const byDate = new Map();
  for (const r of rowsOf(payload)) {
    const date = isoDate(pick(r, ["date", "day"]));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const cur = byDate.get(date) || { date, activeUsers: 0, newUsers: 0, engagementSeconds: 0, sessions: 0 };
    cur.activeUsers += num(pick(r, ["activeUsers", "active_users", "dau", "users"], 0));
    cur.newUsers += num(pick(r, ["newUsers", "new_users", "installs"], 0));
    cur.engagementSeconds += num(pick(r, ["engagementSeconds", "engagement_seconds", "userEngagementDuration", "playTimeSec"], 0));
    cur.sessions += num(pick(r, ["sessions"], 0));
    byDate.set(date, cur);
  }
  const all = [];
  const today = new Date();
  for (let i = days * 2 - 1; i >= 0; i--) {
    const date = toIso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i));
    all.push(byDate.get(date) || { date, activeUsers: 0, newUsers: 0, engagementSeconds: 0, sessions: 0 });
  }
  return { current: all.slice(days), previous: all.slice(0, days) };
}

async function categories(key, days) {
  const rows = rowsOf(await request(key, days))
    .map((r) => {
      const name = String(pick(r, ["name", "label", "device", "deviceCategory", "country", "reason"], "Không rõ"));
      return { name: name === "(not set)" ? "Không rõ" : name, value: num(pick(r, ["users", "activeUsers", "count", "value", "eventCount"], 0)) };
    })
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = sumBy(rows, "value");
  return rows.map((r) => ({ ...r, share: total ? (r.value / total) * 100 : 0 }));
}
export const getDevices = (days) => categories("devices", days);
export const getCountries = (days) => categories("countries", days);
export const getFailReasons = (days) => categories("failReasons", days);

export async function getLevels(days) {
  const levels = rowsOf(await request("levels", days))
    .map((r) => {
      const wins = num(pick(r, ["wins", "win"], 0));
      const losses = num(pick(r, ["losses", "loss", "fails"], 0));
      const games = wins + losses;
      const starts = num(pick(r, ["starts", "plays", "attempts"], games)) || games;
      const players = num(pick(r, ["players", "users", "startUsers"], starts)) || starts;
      return {
        level: String(pick(r, ["level", "levelName", "level_name", "name"], "?")),
        players, starts, wins, losses, games,
        winRate: games ? (wins / games) * 100 : null,
        avgDurationSec: num(pick(r, ["avgDurationSec", "avg_duration_sec", "duration", "avgDuration"], 0)),
        dropOff: null,
      };
    })
    .filter((l) => l.level !== "(not set)" && (l.players > 0 || l.games > 0))
    .sort((a, b) => a.level.localeCompare(b.level, "vi", { numeric: true }));
  // % người chơi "rơi" so với màn liền trước
  for (let i = 1; i < levels.length; i++) {
    const prev = levels[i - 1].players;
    levels[i].dropOff = prev ? Math.max(0, ((prev - levels[i].players) / prev) * 100) : null;
  }
  return levels;
}

// Tùy chọn: lỗi hoặc thiếu thì trả null để giao diện báo "chưa có dữ liệu".
export async function getRetention(days) {
  try {
    const p = await request("retention", days);
    const o = Array.isArray(p) ? p[0] : p?.data && !Array.isArray(p.data) ? p.data : p?.rows?.[0] ?? p;
    const d1 = pick(o, ["d1", "day1"]), d7 = pick(o, ["d7", "day7"]), d30 = pick(o, ["d30", "day30"]);
    if (d1 == null && d7 == null && d30 == null) return null;
    return { d1: num(d1), d7: num(d7), d30: num(d30), installs: pick(o, ["installs", "cohortSize"]) == null ? null : num(pick(o, ["installs", "cohortSize"])) };
  } catch {
    return null;
  }
}

// ---------- Kiểm tra kết nối (trang Cài đặt) ----------
export async function probe(key, days = 28) {
  const t = performance.now();
  try {
    const payload = await raw(key, days);
    const rows = rowsOf(payload).length;
    return { ok: true, ms: Math.round(performance.now() - t), rows: rows || (payload && typeof payload === "object" ? 1 : 0) };
  } catch (e) {
    return { ok: false, ms: Math.round(performance.now() - t), error: e.message };
  }
}
