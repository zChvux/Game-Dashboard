import { startPage, row, card, loadInto } from "../ui.js";
import { getApiBase, isDemo, setApiBase, probe, clearCache } from "../api.js";
import { CONFIG } from "../config.js";
import { CONTRACT } from "../contract.js";
import { h } from "../dom.js";
import { fmt } from "../format.js";

startPage({ key: "settings", title: "Kết nối dữ liệu", sub: "Trỏ dashboard tới API của bên giữ dữ liệu Firebase", range: false }, (root, ctx) => {
  // --- Địa chỉ API ---
  const conn = card({ title: "Địa chỉ API", sub: isDemo() ? "Hiện đang dùng dữ liệu mẫu." : `Hiện đang dùng: ${getApiBase()}`, span: "c12" });
  const input = h("input", { class: "input", type: "text", id: "api", value: getApiBase(), placeholder: "https://api.example.com/v1", "aria-label": "Địa chỉ API", autocomplete: "off", spellcheck: "false" });
  const msg = h("p", { class: "note", role: "status" });
  const save = () => {
    const v = input.value.trim();
    if (v && !/^https?:\/\//i.test(v) && !v.startsWith("/")) {
      msg.textContent = "Địa chỉ phải bắt đầu bằng http://, https:// hoặc /.";
      return;
    }
    setApiBase(v);
    location.reload();
  };
  conn.body.append(
    h("div", { class: "form-row" },
      input,
      h("button", { class: "btn primary", type: "button", onclick: save }, "Lưu và dùng"),
      h("button", { class: "btn", type: "button", onclick: () => { input.value = ""; save(); } }, "Dùng dữ liệu mẫu")),
    msg,
    h("p", { class: "note" },
      "Địa chỉ này chỉ lưu trong trình duyệt của bạn. Muốn áp dụng cho mọi người xem, sửa API_BASE trong assets/js/config.js rồi deploy lại. ",
      `Bên API cần bật CORS cho nguồn ${location.origin}.`));

  // --- Kiểm tra từng endpoint ---
  const test = card({
    title: "Kiểm tra kết nối", sub: "Gọi thử từng endpoint và đo thời gian", span: "c12",
    actions: h("button", { class: "btn", type: "button", onclick: run }, "Chạy kiểm tra"),
  });
  const out = h("div", {});
  test.body.append(out);
  async function run() {
    clearCache();
    out.replaceChildren(h("p", { class: "muted" }, "Đang kiểm tra…"));
    const results = await Promise.all(CONTRACT.map(async (c) => ({ c, r: await probe(c.key, 28) })));
    if (!ctx.current()) return;
    out.replaceChildren(
      h("div", { class: "scroll" },
        h("table", {},
          h("thead", {}, h("tr", {}, ["Dữ liệu", "Đường dẫn", "Kết quả", "Thời gian", "Số dòng"].map((t) => h("th", { scope: "col" }, t)))),
          h("tbody", {}, results.map(({ c, r }) => h("tr", {},
            h("td", {}, c.title),
            h("td", {}, h("code", {}, CONFIG.ENDPOINTS[c.key])),
            h("td", {}, r.ok ? "✓ Đạt" : `✗ ${r.error}${c.required ? "" : " (tùy chọn)"}`),
            h("td", {}, `${fmt(r.ms)} ms`),
            h("td", {}, r.ok ? fmt(r.rows) : "–")))))));
  }

  // --- Hợp đồng dữ liệu ---
  const doc = card({ title: "Định dạng dữ liệu cần có", sub: "Gửi mục này cho bên giữ dữ liệu. Mọi endpoint nhận ?days=N và trả JSON; nếu họ trả khác, chỉ cần sửa assets/js/api.js.", span: "c12" });
  doc.body.append(...CONTRACT.map((c) =>
    h("details", { class: "contract" },
      h("summary", {}, `${c.title} · `, h("code", {}, `GET ${c.path}?days=28`), c.required ? "" : " · tùy chọn"),
      h("p", { class: "note" }, c.desc),
      h("div", { class: "scroll", style: { marginTop: "8px" } },
        h("table", {}, h("tbody", {}, c.fields.map(([k, d]) => h("tr", {}, h("td", {}, h("code", {}, k)), h("td", {}, d)))))),
      h("pre", {}, JSON.stringify(c.example, null, 2)))));

  root.append(...[conn, test, doc].map((c) => { const g = row(); g.append(c.el); return g; }));
  run();
});
