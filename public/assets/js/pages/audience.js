import { startPage, row, card, kpiRow, loadInto, dataTable } from "../ui.js";
import { getDevices, getCountries } from "../api.js";
import { hBars } from "../charts.js";
import { fmt, fmtPct, deviceName } from "../format.js";

startPage({ key: "audience", title: "Thiết bị & quốc gia", sub: "Ai đang chơi game, và chơi trên gì" }, (root, ctx) => {
  const { days } = ctx;

  root.append(
    kpiRow(ctx, async () => {
      const [dev, cty] = await Promise.all([getDevices(days), getCountries(days)]);
      return { dev, cty };
    }, ({ dev, cty }) => [
      { label: "Người chơi (theo thiết bị)", value: fmt(dev.reduce((a, r) => a + r.value, 0)) },
      { label: "Thiết bị phổ biến nhất", value: dev[0] ? deviceName(dev[0].name) : "–", hint: dev[0] ? `${fmtPct(dev[0].share)} người chơi` : "" },
      { label: "Số quốc gia", value: fmt(cty.length) },
      { label: "Quốc gia đông nhất", value: cty[0]?.name ?? "–", hint: cty[0] ? `${fmtPct(cty[0].share)} người chơi` : "" },
    ]),
  );

  const r2 = row();
  const dev = card({ title: "Loại thiết bị", sub: "Người chơi theo thiết bị", span: "c6", tag: "Firebase" });
  const cty = card({ title: "Top 10 quốc gia", sub: "Người chơi theo quốc gia", span: "c6", tag: "Firebase" });
  r2.append(dev.el, cty.el);
  root.append(r2);
  loadInto(dev.body, ctx, () => getDevices(days), (body, rows) => {
    if (!rows.length) return false;
    hBars(body, rows.map((r) => ({ label: deviceName(r.name), value: r.value })));
  });
  loadInto(cty.body, ctx, () => getCountries(days), (body, rows) => {
    if (!rows.length) return false;
    hBars(body, rows.slice(0, 10).map((r) => ({ label: r.name, value: r.value })));
  });

  const r3 = row();
  const t1 = card({ title: "Bảng thiết bị", span: "c6" });
  const t2 = card({ title: "Bảng quốc gia", span: "c6" });
  r3.append(t1.el, t2.el);
  root.append(r3);
  const cols = (label) => [
    { key: "name", label },
    { key: "value", label: "Người chơi", align: "right", render: (r) => fmt(r.value) },
    { key: "share", label: "Tỉ lệ", align: "right", render: (r) => fmtPct(r.share) },
  ];
  loadInto(t1.body, ctx, () => getDevices(days), (body, rows) => {
    if (!rows.length) return false;
    body.append(dataTable({ columns: cols("Thiết bị"), rows: rows.map((r) => ({ ...r, name: deviceName(r.name) })), csvName: `thiet-bi-${days}-ngay.csv` }));
  });
  loadInto(t2.body, ctx, () => getCountries(days), (body, rows) => {
    if (!rows.length) return false;
    body.append(dataTable({ columns: cols("Quốc gia"), rows, csvName: `quoc-gia-${days}-ngay.csv`, searchable: true }));
  });
});
