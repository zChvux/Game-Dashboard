import { startPage, row, card, kpiRow, loadInto, dataTable } from "../ui.js";
import { getLevels, getFailReasons } from "../api.js";
import { barChart, hBars } from "../charts.js";
import { summarizeLevels } from "../metrics.js";
import { fmt, fmtPct, fmtDuration } from "../format.js";
import { h } from "../dom.js";

const difficulty = (wr) => (wr == null ? "–" : wr >= 70 ? "Dễ" : wr >= 40 ? "Vừa" : "Khó");

startPage({ key: "levels", title: "Màn chơi", sub: "Độ khó, tỉ lệ thắng và nơi người chơi bỏ cuộc" }, (root, ctx) => {
  const { days } = ctx;

  root.append(
    kpiRow(ctx, () => getLevels(days), (lv) => {
      const S = summarizeLevels(lv);
      return [
        { label: "Số màn có người chơi", value: fmt(S.count), hint: `${fmt(S.games)} lượt chơi` },
        { label: "Tỉ lệ thắng chung", value: fmtPct(S.winRate), hint: `${fmt(S.wins)} lượt thắng` },
        { label: "Màn khó nhất", value: S.hardest?.level ?? "–", hint: S.hardest ? `Chỉ thắng ${fmtPct(S.hardest.winRate)}` : "" },
        { label: "Rời bỏ nhiều nhất", value: S.worstDrop?.level ?? "–", hint: S.worstDrop ? `${fmtPct(S.worstDrop.dropOff)} không đi tiếp từ màn trước` : "Không có màn nào mất người chơi" },
      ];
    }),
  );

  const r2 = row();
  const funnel = card({ title: "Người chơi theo màn", sub: "Phễu: số người bắt đầu từng màn", span: "c6", tag: "Tự tạo" });
  const win = card({ title: "Tỉ lệ thắng theo màn", sub: "Thắng / (thắng + thua)", span: "c6", tag: "Tự tạo" });
  r2.append(funnel.el, win.el);
  root.append(r2);
  loadInto(funnel.body, ctx, () => getLevels(days), (body, lv) => {
    if (!lv.length) return false;
    barChart(body, {
      labels: lv.map((l) => l.level), series: [{ name: "Người chơi", values: lv.map((l) => l.players) }],
      tipExtra: (i) => (lv[i].dropOff != null ? [{ label: "Rời đi so với màn trước", value: fmtPct(lv[i].dropOff) }] : []),
    });
  }, { height: 260 });
  loadInto(win.body, ctx, () => getLevels(days), (body, lv) => {
    if (!lv.some((l) => l.games)) return false;
    barChart(body, {
      labels: lv.map((l) => l.level), series: [{ name: "Tỉ lệ thắng", values: lv.map((l) => Math.round((l.winRate ?? 0) * 10) / 10) }],
      max: 100, yFmt: (v) => v + "%", valueFmt: (v) => fmt(v, 1) + "%",
      tipExtra: (i) => [{ label: "Số lượt chơi", value: fmt(lv[i].games) }],
    });
  }, { height: 260 });

  const r3 = row();
  const dur = card({ title: "Thời gian một lượt chơi", sub: "Giây, trung bình theo màn", span: "c6", tag: "Tự tạo" });
  const fail = card({ title: "Nguyên nhân thua", sub: "Số lượt thua", span: "c6", tag: "Tự tạo" });
  r3.append(dur.el, fail.el);
  root.append(r3);
  loadInto(dur.body, ctx, () => getLevels(days), (body, lv) => {
    if (!lv.some((l) => l.avgDurationSec)) return false;
    barChart(body, {
      labels: lv.map((l) => l.level), series: [{ name: "Giây", values: lv.map((l) => Math.round(l.avgDurationSec * 10) / 10) }],
      valueFmt: (v) => fmtDuration(v),
    });
  }, { height: 260 });
  loadInto(fail.body, ctx, () => getFailReasons(days), (body, rows) => {
    if (!rows.length) return false;
    hBars(body, rows.map((r) => ({ label: r.name, value: r.value })));
  });

  const r4 = row();
  const table = card({ title: "Chi tiết từng màn", sub: "Bấm tiêu đề cột để sắp xếp. Độ khó: ≥70% thắng là Dễ, 40–70% là Vừa, dưới 40% là Khó.", span: "c12" });
  r4.append(table.el);
  root.append(r4);
  loadInto(table.body, ctx, () => getLevels(days), (body, lv) => {
    if (!lv.length) return false;
    const cols = [
      { key: "level", label: "Màn" },
      { key: "players", label: "Người chơi", align: "right", render: (r) => fmt(r.players) },
      { key: "games", label: "Lượt chơi", align: "right", render: (r) => fmt(r.games) },
      { key: "wins", label: "Thắng", align: "right", render: (r) => fmt(r.wins) },
      { key: "losses", label: "Thua", align: "right", render: (r) => fmt(r.losses) },
      {
        key: "winRate", label: "Tỉ lệ thắng", align: "right", value: (r) => (r.winRate == null ? null : Math.round(r.winRate * 10) / 10),
        render: (r) => r.winRate == null ? "–" : h("div", { class: "cell-bar" }, h("span", {}, h("i", { style: { width: `${Math.min(100, r.winRate)}%` } })), fmtPct(r.winRate)),
      },
      { key: "difficulty", label: "Độ khó", value: (r) => difficulty(r.winRate), render: (r) => h("span", { class: "chip" }, difficulty(r.winRate)) },
      { key: "avgDurationSec", label: "TG / lượt", align: "right", render: (r) => fmtDuration(r.avgDurationSec) },
      { key: "dropOff", label: "Rời đi", align: "right", value: (r) => (r.dropOff == null ? null : Math.round(r.dropOff * 10) / 10), render: (r) => (r.dropOff == null ? "–" : fmtPct(r.dropOff)) },
    ];
    body.append(dataTable({ columns: cols, rows: lv, csvName: `man-choi-${days}-ngay.csv`, searchable: true }));
  }, { height: 260 });
});
