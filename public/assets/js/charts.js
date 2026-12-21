// Biểu đồ SVG tự vẽ, vẽ lại theo bề rộng thật của khung chứa (chữ luôn đúng cỡ).
// Chỉ dùng tối đa 2 màu (--s1, --s2) đã kiểm tra mù màu; màn tối dùng bộ màu riêng trong CSS.
import { h, svg } from "./dom.js";
import { fmt, fmtCompact } from "./format.js";

export const seriesColor = (i) => `var(--s${(i % 2) + 1})`;

export function niceScale(max, ticks = 4) {
  if (!(max > 0)) return { max: ticks, step: 1, ticks };
  const raw = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw - 1e-12);
  return { max: step * ticks, step, ticks };
}

// ---------- Tooltip dùng chung ----------
let tipEl;
export function showTip(x, y, title, rows) {
  if (!tipEl) {
    tipEl = h("div", { class: "tip", role: "tooltip" });
    document.body.append(tipEl);
  }
  tipEl.replaceChildren(
    h("div", { class: "tip-title" }, title),
    ...rows.map((r) =>
      h("div", { class: "tip-row" }, r.color ? h("i", { style: { background: r.color } }) : null, h("span", {}, r.label), h("b", {}, r.value)),
    ),
  );
  tipEl.style.display = "block";
  const w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
  tipEl.style.left = Math.max(8, Math.min(x + 14, innerWidth - w - 8)) + "px";
  tipEl.style.top = Math.max(8, y - hh - 12) + "px";
}
export function hideTip() {
  if (tipEl) tipEl.style.display = "none";
}

// ---------- Khung co giãn ----------
function responsive(host, draw) {
  let lastW = 0;
  const render = () => {
    const w = Math.floor(host.clientWidth);
    if (!w || w === lastW) return;
    lastW = w;
    host.querySelector("svg")?.remove();
    hideTip();
    host.append(draw(w));
  };
  new ResizeObserver(() => requestAnimationFrame(render)).observe(host);
  render();
}

function legend(container, series) {
  if (series.length < 2) return;
  container.append(
    h("div", { class: "legend" }, series.map((s, i) => h("span", {}, h("i", { style: { background: seriesColor(i) } }), s.name))),
  );
}

// Bảng số liệu thay thế cho người dùng đọc màn hình / muốn xem số
function dataTable(container, head, rows) {
  container.append(
    h("details", { class: "data-details" },
      h("summary", {}, "Xem bảng số liệu"),
      h("div", { class: "scroll" },
        h("table", {}, h("thead", {}, h("tr", {}, head.map((c) => h("th", { scope: "col" }, c)))),
          h("tbody", {}, rows.map((r) => h("tr", {}, r.map((c) => h("td", {}, typeof c === "number" ? fmt(c, 1) : c)))))))),
  );
}

function axes(el, w, H, L, R, T, B, sc, yFmt) {
  const y = (v) => T + (H - T - B) * (1 - v / sc.max);
  for (let i = 0; i <= sc.ticks; i++) {
    const v = i * sc.step;
    el.append(
      svg("line", { x1: L, x2: w - R, y1: y(v), y2: y(v), class: i ? "gridline" : "axisline" }),
      svg("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end", class: "tick" }, yFmt(v)),
    );
  }
  return y;
}

// ---------- Biểu đồ đường ----------
export function lineChart(container, { labels, longLabels, series, height = 240, yFmt = fmtCompact, valueFmt = fmt, area = false, table = true }) {
  legend(container, series);
  const host = h("div", { class: "chart-host" });
  container.append(host);
  const n = labels.length;
  responsive(host, (w) => {
    const L = 46, R = 18, T = 12, B = 28, H = height;
    const sc = niceScale(Math.max(0, ...series.flatMap((s) => s.values)));
    const el = svg("svg", { width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "img", "aria-label": series.map((s) => s.name).join(", ") });
    const y = axes(el, w, H, L, R, T, B, sc, yFmt);
    const step = n > 1 ? (w - L - R) / (n - 1) : 0;
    const x = (i) => (n > 1 ? L + i * step : (L + w - R) / 2);

    const per = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((w - L - R) / 64))));
    labels.forEach((lb, i) => {
      if ((n - 1 - i) % per === 0) el.append(svg("text", { x: x(i), y: H - 8, "text-anchor": "middle", class: "tick" }, lb));
    });

    series.forEach((s, k) => {
      const d = s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
      if (area && k === 0 && n > 1) {
        el.append(svg("path", { d: `${d}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`, style: `fill:${seriesColor(k)};fill-opacity:.10` }));
      }
      el.append(svg("path", { d, class: "line", style: `stroke:${seriesColor(k)}` }));
    });

    const cross = svg("line", { y1: T, y2: H - B, class: "cross", visibility: "hidden" });
    const dots = series.map((s, k) => svg("circle", { r: 4.5, class: "dot", style: `fill:${seriesColor(k)}`, visibility: "hidden" }));
    el.append(cross, ...dots);
    if (n === 1) dots.forEach((d, k) => { d.setAttribute("cx", x(0)); d.setAttribute("cy", y(series[k].values[0])); d.setAttribute("visibility", "visible"); });

    const hit = svg("rect", { x: L, y: T, width: w - L - R, height: H - T - B, fill: "transparent" });
    hit.addEventListener("pointermove", (e) => {
      const px = e.clientX - el.getBoundingClientRect().left;
      const i = n > 1 ? Math.min(n - 1, Math.max(0, Math.round((px - L) / step))) : 0;
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
      dots.forEach((d, k) => { d.setAttribute("cx", x(i)); d.setAttribute("cy", y(series[k].values[i])); d.setAttribute("visibility", "visible"); });
      showTip(e.clientX, e.clientY, longLabels?.[i] ?? labels[i], series.map((s, k) => ({ label: s.name, value: valueFmt(s.values[i]), color: seriesColor(k) })));
    });
    hit.addEventListener("pointerleave", () => {
      hideTip();
      if (n > 1) { cross.setAttribute("visibility", "hidden"); dots.forEach((d) => d.setAttribute("visibility", "hidden")); }
    });
    el.append(hit);
    return el;
  });
  if (table) dataTable(container, ["Mốc", ...series.map((s) => s.name)], labels.map((l, i) => [longLabels?.[i] ?? l, ...series.map((s) => s.values[i])]));
}

// ---------- Biểu đồ cột (nhóm hoặc chồng) ----------
function topRound(x, y, w, hgt, r) {
  r = Math.max(0, Math.min(r, hgt, w / 2));
  return `M${x},${y + hgt}V${y + r}${r ? `Q${x},${y} ${x + r},${y}` : ""}H${x + w - r}${r ? `Q${x + w},${y} ${x + w},${y + r}` : ""}V${y + hgt}Z`;
}

export function barChart(container, { labels, series, height = 240, yFmt = fmtCompact, valueFmt = fmt, stacked = false, max, tipExtra, table = true }) {
  legend(container, series);
  const host = h("div", { class: "chart-host" });
  container.append(host);
  const n = labels.length;
  const totals = labels.map((_, i) => series.reduce((a, s) => a + s.values[i], 0));
  responsive(host, (w) => {
    const L = 46, R = 10, T = 16, B = 30, H = height;
    const top = max ?? (stacked ? Math.max(0, ...totals) : Math.max(0, ...series.flatMap((s) => s.values)));
    const sc = niceScale(top);
    const el = svg("svg", { width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "img", "aria-label": series.map((s) => s.name).join(", ") });
    const y = axes(el, w, H, L, R, T, B, sc, yFmt);
    const group = (w - L - R) / n;
    const k = series.length;
    const bw = stacked || k === 1 ? Math.min(40, group * 0.62) : Math.min(30, (group * 0.74 - 2 * (k - 1)) / k);
    const every = Math.max(1, Math.ceil(30 / group));
    const maxCh = Math.max(3, Math.floor((group * every) / 6.4));
    const showValues = !stacked && k === 1 && group >= 34 && n <= 14;

    labels.forEach((lb, i) => {
      const cx = L + group * (i + 0.5);
      const bg = svg("rect", { x: L + group * i, y: T, width: group, height: H - T - B, class: "hoverbg", visibility: "hidden" });
      el.append(bg);

      if (stacked) {
        let acc = 0;
        series.forEach((s, j) => {
          const v = s.values[i];
          const y1 = y(acc), y2 = y(acc + v);
          const gap = j ? 2 : 0;
          const hgt = Math.max(0, y1 - y2 - gap);
          if (hgt > 0) el.append(svg("path", { d: topRound(cx - bw / 2, y2, bw, hgt, j === k - 1 ? 4 : 0), style: `fill:${seriesColor(j)}` }));
          acc += v;
        });
      } else {
        const total = bw * k + 2 * (k - 1);
        series.forEach((s, j) => {
          const v = s.values[i], x0 = cx - total / 2 + j * (bw + 2), yy = y(v);
          if (v > 0) el.append(svg("path", { d: topRound(x0, yy, bw, y(0) - yy, 4), style: `fill:${seriesColor(j)}` }));
          if (showValues) el.append(svg("text", { x: cx, y: yy - 5, class: "val" }, valueFmt(v)));
        });
      }
      if (i % every === 0) {
        el.append(svg("text", { x: cx, y: H - 10, "text-anchor": "middle", class: "tick" }, lb.length > maxCh ? lb.slice(0, maxCh - 1) + "…" : lb));
      }

      const hit = svg("rect", { x: L + group * i, y: T, width: group, height: H - T - B, fill: "transparent" });
      hit.addEventListener("pointermove", (e) => {
        bg.setAttribute("visibility", "visible");
        const rows = series.map((s, j) => ({ label: s.name, value: valueFmt(s.values[i]), color: seriesColor(j) }));
        if (stacked) rows.push({ label: "Tổng", value: valueFmt(totals[i]) });
        if (tipExtra) rows.push(...tipExtra(i));
        showTip(e.clientX, e.clientY, lb, rows);
      });
      hit.addEventListener("pointerleave", () => { bg.setAttribute("visibility", "hidden"); hideTip(); });
      el.append(hit);
    });
    return el;
  });
  if (table) dataTable(container, ["Mục", ...series.map((s) => s.name)], labels.map((l, i) => [l, ...series.map((s) => s.values[i])]));
}

// ---------- Thanh ngang (danh sách xếp hạng) ----------
export function hBars(container, rows, { valueFmt = fmt } = {}) {
  const total = rows.reduce((a, r) => a + r.value, 0);
  const max = Math.max(...rows.map((r) => r.value), 1);
  container.append(
    h("ul", { class: "hbars" },
      rows.map((r) =>
        h("li", {},
          h("span", { class: "hb-label", title: r.label }, r.label),
          h("span", { class: "hb-track" }, h("span", { class: "hb-fill", style: { width: `${(r.value / max) * 100}%` } })),
          h("span", { class: "hb-val" }, valueFmt(r.value), total ? h("small", {}, ` · ${fmt((r.value / total) * 100, 1)}%`) : null)))),
  );
}

// ---------- Đường nhỏ trong thẻ KPI ----------
export function sparkline(values, w = 84, hgt = 30) {
  const max = Math.max(...values, 1), min = Math.min(...values, 0);
  const n = values.length;
  if (n < 2) return null;
  const x = (i) => 2 + (i * (w - 4)) / (n - 1);
  const y = (v) => 3 + (hgt - 6) * (1 - (v - min) / (max - min || 1));
  return svg("svg", { width: w, height: hgt, viewBox: `0 0 ${w} ${hgt}`, "aria-hidden": "true", class: "spark" },
    svg("path", { d: values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(""), class: "line", style: "stroke:var(--s1);stroke-width:1.5" }),
    svg("circle", { cx: x(n - 1), cy: y(values[n - 1]), r: 2.5, style: "fill:var(--s1)" }));
}
