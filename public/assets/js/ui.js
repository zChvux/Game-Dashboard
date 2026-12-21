// Khung giao diện dùng chung: thanh bên, thanh trên, thẻ, KPI, bảng, trạng thái tải/lỗi.
import { CONFIG } from "./config.js";
import { h, svg } from "./dom.js";
import { clearCache, getApiBase, isDemo, lastUpdated, onFetch } from "./api.js";
import { fmt } from "./format.js";
import { sparkline } from "./charts.js";

const NAV = [
  { href: "index.html", key: "overview", label: "Tổng quan", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { href: "players.html", key: "players", label: "Người chơi", icon: "M16 19v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1M10 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 19v-1a4 4 0 0 0-3-3.9M15 5.1a3 3 0 0 1 0 5.8" },
  { href: "levels.html", key: "levels", label: "Màn chơi", icon: "M5 21V4M5 5h13l-2.5 4L18 13H5" },
  { href: "audience.html", key: "audience", label: "Thiết bị & quốc gia", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" },
  { href: "settings.html", key: "settings", label: "Kết nối dữ liệu", icon: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6" },
];
const icon = (d) => svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d }));

// ---------- Khoảng ngày & giao diện sáng/tối ----------
export function getDays() {
  const fromUrl = Number(new URLSearchParams(location.search).get("days"));
  if (CONFIG.RANGES.includes(fromUrl)) return fromUrl;
  try {
    const saved = Number(localStorage.getItem("ga.days"));
    if (CONFIG.RANGES.includes(saved)) return saved;
  } catch { /* bỏ qua */ }
  return CONFIG.DEFAULT_DAYS;
}
function saveDays(d) {
  try { localStorage.setItem("ga.days", d); } catch { /* bỏ qua */ }
  try {
    const u = new URL(location.href);
    u.searchParams.set("days", d);
    history.replaceState(null, "", u);
  } catch { /* bỏ qua */ }
}
const currentTheme = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
function toggleTheme() {
  const next = currentTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("ga.theme", next); } catch { /* bỏ qua */ }
  // Biểu đồ dùng biến CSS nên tự đổi màu, không cần vẽ lại
}

// ---------- Khung trang ----------
function buildShell({ key, title, sub, range }, state) {
  const stamp = h("span", { class: "stamp", role: "status" });
  const shell = h("div", { class: "shell" });
  const closeMenu = () => shell.classList.remove("open");

  const side = h("aside", { class: "side", id: "side", "aria-label": "Điều hướng" },
    h("div", { class: "brand" },
      h("span", { class: "brand-mark", "aria-hidden": "true" }, svg("svg", { viewBox: "0 0 24 24", width: 16, height: 16 }, svg("path", { d: "M5 19V11M12 19V5M19 19v-6", stroke: "currentColor", "stroke-width": 2.4, "stroke-linecap": "round", fill: "none" }))),
      h("span", {}, CONFIG.APP_NAME)),
    h("nav", { class: "nav" }, NAV.map((n) => h("a", { href: n.href, "aria-current": n.key === key ? "page" : null, onclick: closeMenu }, icon(n.icon), n.label))),
    h("div", { class: "side-foot" }, h("div", { class: "game" }, CONFIG.GAME_NAME), h("div", {}, isDemo() ? "Dữ liệu mẫu" : "Đã kết nối API")));

  const seg = range
    ? h("div", { class: "seg", role: "radiogroup", "aria-label": "Khoảng thời gian" },
        CONFIG.RANGES.map((d) =>
          h("button", {
            type: "button", role: "radio", "aria-checked": String(d === state.days), "data-d": d,
            onclick: (e) => {
              seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b === e.currentTarget)));
              state.onRange(d);
            },
          }, `${d} ngày`)))
    : null;

  const top = h("header", { class: "topbar" },
    h("button", { class: "btn icon menu-btn", type: "button", "aria-label": "Mở menu", "aria-controls": "side", onclick: () => shell.classList.toggle("open") }, icon("M4 7h16M4 12h16M4 17h16")),
    h("div", { class: "titles" }, h("h1", {}, title), sub ? h("p", {}, sub) : null),
    h("div", { class: "tools" },
      stamp, seg,
      range ? h("button", { class: "btn", type: "button", onclick: state.onRefresh }, icon("M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"), "Làm mới") : null,
      h("button", { class: "btn icon", type: "button", "aria-label": "Đổi giao diện sáng/tối", onclick: toggleTheme }, icon("M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"))));

  const content = h("main", { id: "content", tabindex: "-1" });
  const banner = isDemo() && key !== "settings"
    ? h("div", { class: "banner", role: "note" }, h("b", {}, "Đang hiển thị dữ liệu mẫu."), " Các con số này không phải của game. ", h("a", { href: "settings.html" }, "Kết nối API →"))
    : null;

  shell.append(side, h("div", { class: "scrim", onclick: closeMenu }),
    h("div", { class: "main" }, top, banner, content,
      h("footer", { class: "foot" }, `${CONFIG.APP_NAME} · ${CONFIG.GAME_NAME}`, isDemo() ? "" : ` · Nguồn: ${new URL(getApiBase(), location.href).host}`)));
  document.body.append(shell);
  addEventListener("keydown", (e) => e.key === "Escape" && closeMenu());

  const setStamp = () => {
    const t = lastUpdated();
    stamp.textContent = isDemo() ? "Dữ liệu mẫu" : t ? `Cập nhật ${t.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}` : "";
  };
  onFetch(setStamp);
  setStamp();
  return content;
}

export function startPage(opts, render) {
  const range = opts.range !== false;
  document.title = `${opts.title} · ${CONFIG.APP_NAME}`;
  const state = { days: getDays() };
  let runId = 0;
  async function run() {
    const id = ++runId;
    const ctx = { days: state.days, current: () => id === runId };
    content.replaceChildren();
    try {
      await render(content, ctx);
    } catch (e) {
      console.error(e);
      content.replaceChildren(errorState(e, run));
    }
  }
  state.onRange = (d) => { state.days = d; saveDays(d); run(); };
  state.onRefresh = () => { clearCache(); run(); };
  const content = buildShell({ ...opts, range }, state);
  run();
}

// ---------- Thành phần ----------
export const row = () => h("div", { class: "g" });

export function card({ title, sub, tag, span = "c12", actions } = {}) {
  const body = h("div", { class: "card-body" });
  const el = h("section", { class: `card ${span}` },
    h("div", { class: "card-h" },
      h("div", {}, h("h2", {}, title), sub ? h("p", {}, sub) : null),
      h("div", { class: "card-tools" }, tag ? h("span", { class: "tag" }, tag) : null, actions)),
    body);
  return { el, body };
}

export const skeleton = (height = 180) => h("div", { class: "skeleton", style: { height: height + "px" }, "aria-hidden": "true" });

export function errorState(err, retry) {
  return h("div", { class: "state error", role: "alert" },
    h("b", {}, "Không tải được dữ liệu"),
    h("p", {}, err?.message || String(err)),
    retry ? h("button", { class: "btn", type: "button", onclick: retry }, "Thử lại") : null);
}
export const emptyState = (msg = "Chưa có dữ liệu trong khoảng thời gian này.") => h("div", { class: "state" }, h("p", {}, msg));

// Tải dữ liệu vào một thẻ: hiện khung chờ -> vẽ -> hoặc báo lỗi / trống (mỗi thẻ độc lập)
export async function loadInto(body, ctx, getData, draw, { height = 200, empty } = {}) {
  body.replaceChildren(skeleton(height));
  try {
    const data = await getData();
    if (!ctx.current()) return;
    body.replaceChildren();
    if (draw(body, data) === false) body.replaceChildren(emptyState(empty));
  } catch (e) {
    if (!ctx.current()) return;
    body.replaceChildren(errorState(e, () => { clearCache(); loadInto(body, ctx, getData, draw, { height, empty }); }));
  }
}

function kpiCard({ label, value, delta, spark, hint }) {
  const arrow = delta == null ? "" : delta > 0.05 ? "▲" : delta < -0.05 ? "▼" : "■";
  return h("section", { class: "card kpi c3" },
    h("div", { class: "kpi-label" }, label),
    h("div", { class: "kpi-row" }, h("div", { class: "kpi-value" }, value), spark ? sparkline(spark) : null),
    h("div", { class: "kpi-delta" },
      delta != null ? [h("b", {}, `${arrow} ${fmt(Math.abs(delta), 1)}%`), " so với kỳ trước"] : hint || " "));
}

export function kpiRow(ctx, getData, build) {
  const el = h("div", { class: "g" }, [0, 1, 2, 3].map(() => h("div", { class: "card kpi c3" }, skeleton(74))));
  (async () => {
    try {
      const data = await getData();
      if (ctx.current()) el.replaceChildren(...build(data).map(kpiCard));
    } catch (e) {
      if (ctx.current()) el.replaceChildren(h("div", { class: "c12" }, errorState(e, () => { clearCache(); location.reload(); })));
    }
  })();
  return el;
}

// ---------- Bảng có sắp xếp, tìm kiếm, xuất CSV ----------
export function downloadCsv(name, head, rows) {
  const esc = (v) => {
    let s = v == null ? "" : String(v);
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s; // chặn công thức khi mở bằng Excel
    return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const text = "\ufeff" + [head, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = h("a", { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function dataTable({ columns, rows, csvName, searchable = false, initialSort, maxHeight = 420 }) {
  let sortKey = initialSort?.key ?? null;
  let dir = initialSort?.dir ?? "asc";
  let q = "";
  const val = (c, r) => (c.value ? c.value(r) : r[c.key]);
  const holder = h("div", { class: "scroll", style: { maxHeight: maxHeight + "px" } });
  const count = h("span", { class: "muted" });
  const visible = () => {
    let list = rows;
    if (q) list = list.filter((r) => columns.some((c) => String(val(c, r) ?? "").toLowerCase().includes(q)));
    if (sortKey) {
      const c = columns.find((x) => x.key === sortKey);
      list = [...list].sort((a, b) => {
        const x = val(c, a), y = val(c, b);
        if (x == null && y == null) return 0;
        if (x == null) return 1;
        if (y == null) return -1;
        const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "vi", { numeric: true });
        return dir === "asc" ? r : -r;
      });
    }
    return list;
  };
  function draw() {
    const list = visible();
    count.textContent = `${fmt(list.length)} dòng`;
    holder.replaceChildren(
      h("table", { class: "table" },
        h("thead", {}, h("tr", {}, columns.map((c) =>
          h("th", { scope: "col", class: c.align === "right" ? "r" : "", "aria-sort": sortKey === c.key ? (dir === "asc" ? "ascending" : "descending") : "none" },
            h("button", { type: "button", class: "th-btn", onclick: () => { dir = sortKey === c.key && dir === "asc" ? "desc" : "asc"; sortKey = c.key; draw(); } },
              c.label, h("span", { "aria-hidden": "true" }, sortKey === c.key ? (dir === "asc" ? " ▲" : " ▼") : " ")))))),
        h("tbody", {}, list.map((r) => h("tr", {}, columns.map((c) => h("td", { class: c.align === "right" ? "r" : "" }, c.render ? c.render(r) : val(c, r) ?? "–")))))));
  }
  draw();
  return h("div", { class: "table-block" },
    h("div", { class: "table-tools" },
      searchable ? h("input", { type: "search", class: "input", placeholder: "Tìm…", "aria-label": "Tìm trong bảng", oninput: (e) => { q = e.target.value.trim().toLowerCase(); draw(); } }) : null,
      count, h("span", { class: "grow" }),
      csvName ? h("button", { class: "btn", type: "button", onclick: () => { const l = visible(); downloadCsv(csvName, columns.map((c) => c.label), l.map((r) => columns.map((c) => val(c, r)))); } }, "Xuất CSV") : null),
    holder);
}
