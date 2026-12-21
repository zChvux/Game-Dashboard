import { startPage, row, card, kpiRow, loadInto, dataTable } from "../ui.js";
import { getDaily, getRetention } from "../api.js";
import { lineChart, barChart } from "../charts.js";
import { summarizeDaily, weekdayAverage } from "../metrics.js";
import { fmt, fmtDuration, fmtDay, fmtDayLong, pctChange } from "../format.js";

startPage({ key: "players", title: "Người chơi", sub: "Hoạt động, người mới và thời gian chơi" }, (root, ctx) => {
  const { days } = ctx;

  root.append(
    kpiRow(ctx, () => getDaily(days), (d) => {
      const cur = summarizeDaily(d.current), prev = summarizeDaily(d.previous);
      return [
        { label: "Người chơi hoạt động / ngày", value: fmt(cur.avgDau), delta: pctChange(cur.avgDau, prev.avgDau), spark: d.current.map((r) => r.activeUsers) },
        { label: "Cao nhất trong kỳ", value: fmt(cur.peak?.activeUsers ?? 0), hint: cur.peak?.activeUsers ? fmtDayLong(cur.peak.date) : "" },
        { label: "Người chơi mới", value: fmt(cur.newUsers), delta: pctChange(cur.newUsers, prev.newUsers), spark: d.current.map((r) => r.newUsers) },
        { label: "Thời gian chơi / người / ngày", value: fmtDuration(cur.perUser), delta: pctChange(cur.perUser, prev.perUser), spark: d.current.map((r) => (r.activeUsers ? r.engagementSeconds / r.activeUsers : 0)) },
      ];
    }),
  );

  const r2 = row();
  const dau = card({ title: "Người chơi hoạt động và người mới", span: "c8", tag: "Firebase" });
  const ret = card({ title: "Giữ chân người chơi", sub: "% quay lại sau 1, 7, 30 ngày", span: "c4" });
  r2.append(dau.el, ret.el);
  root.append(r2);
  loadInto(dau.body, ctx, () => getDaily(days), (body, d) => {
    if (!d.current.some((r) => r.activeUsers || r.newUsers)) return false;
    lineChart(body, {
      labels: d.current.map((r) => fmtDay(r.date)), longLabels: d.current.map((r) => fmtDayLong(r.date)),
      series: [
        { name: "Người chơi hoạt động", values: d.current.map((r) => r.activeUsers) },
        { name: "Người chơi mới", values: d.current.map((r) => r.newUsers) },
      ],
      area: true,
    });
  }, { height: 280 });
  loadInto(ret.body, ctx, () => getRetention(days), (body, r) => {
    if (!r) return false;
    barChart(body, {
      labels: ["Ngày 1", "Ngày 7", "Ngày 30"], series: [{ name: "Quay lại", values: [r.d1, r.d7, r.d30] }],
      yFmt: (v) => v + "%", valueFmt: (v) => fmt(v, 1) + "%", height: 240, table: false,
    });
  }, { height: 240, empty: "Chưa có dữ liệu giữ chân (API /retention là tùy chọn)." });

  const r3 = row();
  const mix = card({ title: "Người mới và người quay lại", sub: "Người quay lại = hoạt động − mới", span: "c8", tag: "Tự tạo" });
  const week = card({ title: "Theo thứ trong tuần", sub: "Người chơi hoạt động trung bình", span: "c4", tag: "Tự tạo" });
  r3.append(mix.el, week.el);
  root.append(r3);
  loadInto(mix.body, ctx, () => getDaily(days), (body, d) => {
    if (!d.current.some((r) => r.activeUsers)) return false;
    barChart(body, {
      labels: d.current.map((r) => fmtDay(r.date)),
      series: [
        { name: "Người quay lại", values: d.current.map((r) => Math.max(0, r.activeUsers - r.newUsers)) },
        { name: "Người mới", values: d.current.map((r) => Math.min(r.newUsers, r.activeUsers)) },
      ],
      stacked: true,
    });
  }, { height: 280 });
  loadInto(week.body, ctx, () => getDaily(days), (body, d) => {
    if (!d.current.some((r) => r.activeUsers)) return false;
    barChart(body, {
      labels: ["T2", "T3", "T4", "T5", "T6", "T7", "CN"],
      series: [{ name: "Trung bình", values: weekdayAverage(d.current).map((v) => Math.round(v)) }],
      table: false,
    });
  }, { height: 280 });

  const r4 = row();
  const time = card({ title: "Thời gian chơi trung bình mỗi người", sub: "Phút / người chơi hoạt động mỗi ngày", span: "c12", tag: "Firebase" });
  r4.append(time.el);
  root.append(r4);
  loadInto(time.body, ctx, () => getDaily(days), (body, d) => {
    if (!d.current.some((r) => r.engagementSeconds)) return false;
    lineChart(body, {
      labels: d.current.map((r) => fmtDay(r.date)), longLabels: d.current.map((r) => fmtDayLong(r.date)),
      series: [{ name: "Phút / người", values: d.current.map((r) => (r.activeUsers ? Math.round((r.engagementSeconds / r.activeUsers / 60) * 10) / 10 : 0)) }],
      valueFmt: (v) => fmt(v, 1) + " phút", area: true, height: 220,
    });
  }, { height: 220 });

  const r5 = row();
  const table = card({ title: "Dữ liệu theo ngày", sub: "Bấm tiêu đề cột để sắp xếp", span: "c12" });
  r5.append(table.el);
  root.append(r5);
  loadInto(table.body, ctx, () => getDaily(days), (body, d) => {
    const rows = [...d.current].reverse().map((r) => ({
      ...r, returning: Math.max(0, r.activeUsers - r.newUsers),
      minutes: r.activeUsers ? Math.round((r.engagementSeconds / r.activeUsers / 60) * 10) / 10 : 0,
    }));
    const cols = [
      { key: "date", label: "Ngày", render: (r) => fmtDayLong(r.date) },
      { key: "activeUsers", label: "Hoạt động", align: "right", render: (r) => fmt(r.activeUsers) },
      { key: "newUsers", label: "Mới", align: "right", render: (r) => fmt(r.newUsers) },
      { key: "returning", label: "Quay lại", align: "right", render: (r) => fmt(r.returning) },
      { key: "minutes", label: "Phút / người", align: "right", render: (r) => fmt(r.minutes, 1) },
    ];
    if (d.current.some((r) => r.sessions)) cols.push({ key: "sessions", label: "Số phiên", align: "right", render: (r) => fmt(r.sessions) });
    body.append(dataTable({ columns: cols, rows, csvName: `nguoi-choi-${days}-ngay.csv`, initialSort: { key: "date", dir: "desc" } }));
  }, { height: 240 });
});
