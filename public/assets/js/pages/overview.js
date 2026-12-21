import { startPage, row, card, kpiRow, loadInto } from "../ui.js";
import { getDaily, getLevels, getFailReasons, getDevices, getCountries, getRetention } from "../api.js";
import { lineChart, barChart, hBars } from "../charts.js";
import { summarizeDaily, summarizeLevels } from "../metrics.js";
import { fmt, fmtPct, fmtDuration, fmtDay, fmtDayLong, deviceName, pctChange } from "../format.js";
import { h } from "../dom.js";

startPage({ key: "overview", title: "Tổng quan", sub: "Người chơi và màn chơi trong khoảng thời gian đã chọn" }, (root, ctx) => {
  const { days } = ctx;

  root.append(
    kpiRow(
      ctx,
      async () => {
        const [d, lv] = await Promise.all([getDaily(days), getLevels(days).catch(() => null)]);
        return { d, lv };
      },
      ({ d, lv }) => {
        const cur = summarizeDaily(d.current), prev = summarizeDaily(d.previous);
        const L = lv && summarizeLevels(lv);
        return [
          { label: "Người chơi hoạt động / ngày", value: fmt(cur.avgDau), delta: pctChange(cur.avgDau, prev.avgDau), spark: d.current.map((r) => r.activeUsers) },
          { label: "Người chơi mới", value: fmt(cur.newUsers), delta: pctChange(cur.newUsers, prev.newUsers), spark: d.current.map((r) => r.newUsers) },
          { label: "Thời gian chơi / người / ngày", value: fmtDuration(cur.perUser), delta: pctChange(cur.perUser, prev.perUser), spark: d.current.map((r) => (r.activeUsers ? r.engagementSeconds / r.activeUsers : 0)) },
          { label: "Tỉ lệ thắng chung", value: L ? fmtPct(L.winRate) : "–", hint: L ? `${fmt(L.games)} lượt chơi` : "Chưa có dữ liệu màn chơi" },
        ];
      },
    ),
  );

  // Hàng 2: người chơi theo ngày + điểm đáng chú ý
  const r2 = row();
  const dau = card({ title: "Người chơi theo ngày", sub: "Hoạt động và người mới", span: "c8" });
  const insights = card({ title: "Điểm đáng chú ý", sub: "Tự động tính từ dữ liệu", span: "c4" });
  r2.append(dau.el, insights.el);
  root.append(r2);

  loadInto(dau.body, ctx, () => getDaily(days), (body, d) => {
    if (!d.current.some((r) => r.activeUsers || r.newUsers)) return false;
    lineChart(body, {
      labels: d.current.map((r) => fmtDay(r.date)),
      longLabels: d.current.map((r) => fmtDayLong(r.date)),
      series: [
        { name: "Người chơi hoạt động", values: d.current.map((r) => r.activeUsers) },
        { name: "Người chơi mới", values: d.current.map((r) => r.newUsers) },
      ],
      area: true,
    });
  }, { height: 280 });

  loadInto(insights.body, ctx,
    async () => {
      const [d, lv, fr] = await Promise.all([getDaily(days), getLevels(days).catch(() => null), getFailReasons(days).catch(() => null)]);
      return { d, lv, fr };
    },
    (body, { d, lv, fr }) => {
      const items = [];
      const s = summarizeDaily(d.current);
      if (s.peak?.activeUsers) items.push(["Ngày đông nhất", `${fmtDayLong(s.peak.date)}: ${fmt(s.peak.activeUsers)} người chơi.`]);
      const L = lv && summarizeLevels(lv);
      if (L?.hardest) items.push(["Màn khó nhất", `${L.hardest.level} chỉ có ${fmtPct(L.hardest.winRate)} lượt thắng (${fmt(L.hardest.games)} lượt).`]);
      if (L?.worstDrop) items.push(["Người chơi rời nhiều nhất", `Ở ${L.worstDrop.level}: ${fmtPct(L.worstDrop.dropOff)} người chơi không đi tiếp so với màn trước.`]);
      if (fr?.length) items.push(["Nguyên nhân thua phổ biến", `${fr[0].name} chiếm ${fmtPct(fr[0].share)} số lượt thua.`]);
      if (!items.length) return false;
      body.append(h("ul", { class: "insights" }, items.map(([t, text]) => h("li", {}, h("b", {}, t), text))));
    }, { height: 240 });

  // Hàng 3: phễu màn chơi + nguyên nhân thua
  const r3 = row();
  const funnel = card({ title: "Người chơi theo màn", sub: "Số người đã bắt đầu từng màn", span: "c8", tag: "Tự tạo" });
  const fail = card({ title: "Nguyên nhân thua", sub: "Số lượt thua", span: "c4", tag: "Tự tạo" });
  r3.append(funnel.el, fail.el);
  root.append(r3);

  loadInto(funnel.body, ctx, () => getLevels(days), (body, lv) => {
    if (!lv.length) return false;
    barChart(body, {
      labels: lv.map((l) => l.level),
      series: [{ name: "Người chơi", values: lv.map((l) => l.players) }],
      tipExtra: (i) => (lv[i].dropOff != null ? [{ label: "Rời đi so với màn trước", value: fmtPct(lv[i].dropOff) }] : []),
    });
  }, { height: 280 });
  loadInto(fail.body, ctx, () => getFailReasons(days), (body, rows) => {
    if (!rows.length) return false;
    hBars(body, rows.map((r) => ({ label: r.name, value: r.value })));
  });

  // Hàng 4: giữ chân, thiết bị, quốc gia
  const r4 = row();
  const ret = card({ title: "Giữ chân người chơi", sub: "% quay lại sau 1, 7, 30 ngày", span: "c4" });
  const dev = card({ title: "Thiết bị", sub: "Người chơi theo loại thiết bị", span: "c4", tag: "Firebase" });
  const ctry = card({ title: "Top quốc gia", sub: "Người chơi theo quốc gia", span: "c4", tag: "Firebase" });
  r4.append(ret.el, dev.el, ctry.el);
  root.append(r4);

  loadInto(ret.body, ctx, () => getRetention(days), (body, r) => {
    if (!r) return false;
    barChart(body, {
      labels: ["Ngày 1", "Ngày 7", "Ngày 30"],
      series: [{ name: "Quay lại", values: [r.d1, r.d7, r.d30] }],
      yFmt: (v) => v + "%", valueFmt: (v) => fmt(v, 1) + "%", height: 200, table: false,
    });
  }, { empty: "Chưa có dữ liệu giữ chân (API /retention là tùy chọn)." });
  loadInto(dev.body, ctx, () => getDevices(days), (body, rows) => {
    if (!rows.length) return false;
    hBars(body, rows.map((r) => ({ label: deviceName(r.name), value: r.value })));
  });
  loadInto(ctry.body, ctx, () => getCountries(days), (body, rows) => {
    if (!rows.length) return false;
    hBars(body, rows.slice(0, 6).map((r) => ({ label: r.name, value: r.value })));
  });
});
