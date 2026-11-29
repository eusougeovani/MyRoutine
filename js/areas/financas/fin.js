// Finanças (Koinos enxuto): lançamento rápido, contas do mês, por categoria + limites, metas
import { observarFin, salvarFin, removerFin, observarContas, salvarConta, removerConta, pagarConta,
  observarMetas, salvarMeta, removerMeta, observarOrcamento, salvarOrcamento } from "../../dados.js";
import { iso } from "../../datas.js";
import { CATS_SAIDA, CATS_ENTRADA, nomeCat, brl, parseValor, paraCampo, ocorrenciasContas } from "./fin-base.js";
import { itemHTML, esc } from "../../lista.js";

const $ = (s, r = document) => r.querySelector(s);
let ref = new Date(), lanc = [], contas = [], metas = [], lim = {}, ocs = [], offs = [];
const faixa = () => [iso(new Date(ref.getFullYear(), ref.getMonth(), 1)), iso(new Date(ref.getFullYear(), ref.getMonth() + 1, 0))];
const centavosDe = el => parseValor(el.value);

/* ---------- Tela ---------- */
function render() {
  $("#fin-rotulo").textContent = ref.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const ent = lanc.filter(l => l.tipo === "entrada").reduce((s, l) => s + l.valor, 0);
  const sai = lanc.filter(l => l.tipo === "saida").reduce((s, l) => s + l.valor, 0);
  $("#fin-resumo").innerHTML = `<div class="kpi"><strong>${brl(ent)}</strong><span>entrou</span></div>
    <div class="kpi"><strong>${brl(sai)}</strong><span>saiu</span></div><div class="kpi"><strong>${brl(ent - sai)}</strong><span>saldo do mês</span></div>`;

  const [a, b] = faixa(); ocs = ocorrenciasContas(contas, a, b, lanc).sort((x, y) => x.data.localeCompare(y.data));
  $("#fin-contas").innerHTML = ocs.length ? `<ul class="itens">${ocs.map(itemHTML).join("")}</ul>` : `<p class="muted">Nenhuma conta neste mês.</p>`;

  const por = {}; lanc.filter(l => l.tipo === "saida").forEach(l => (por[l.cat || "outros"] = (por[l.cat || "outros"] || 0) + l.valor));
  const max = Math.max(1, ...Object.values(por));
  const linhas = CATS_SAIDA.filter(([k]) => por[k] || lim[k]).map(([k, n]) => {
    const t = por[k] || 0, L = lim[k], pct = Math.min(100, Math.round(t / (L || max) * 100));
    const nota = L ? (t <= L ? `Resta ${brl(L - t)} de ${brl(L)}` : `Passou ${brl(t - L)} do limite de ${brl(L)}`) : "";
    return `<div class="catlin"><div class="catlin__t"><strong>${n}</strong><span>${brl(t)}</span></div>
      <div class="prog"><i style="width:${pct}%"></i></div>${nota ? `<p class="muted">${nota}</p>` : ""}</div>`;
  });
  $("#fin-cats").innerHTML = linhas.join("") || `<p class="muted">Sem gastos neste mês.</p>`;

  $("#fin-metas").innerHTML = metas.length ? metas.map(m => {
    const pct = Math.min(100, Math.round(m.guardado / m.alvo * 100));
    return `<button class="cartao" data-meta="${m.id}"><div class="catlin__t"><strong>${esc(m.nome)}</strong><span>${pct}%</span></div>
      <div class="prog"><i style="width:${pct}%"></i></div><span class="muted">${brl(m.guardado)} de ${brl(m.alvo)}</span></button>`;
  }).join("") : `<p class="muted">Nenhuma meta ainda.</p>`;

  const l = [...lanc].sort((x, y) => y.data.localeCompare(x.data));
  $("#fin-lista").innerHTML = l.length ? `<ul class="itens">${l.map(x => `<li><button class="lin" data-lanc="${x.id}">
    <span class="muted">${x.data.slice(8)}/${x.data.slice(5, 7)}</span><span class="lin__d">${esc(x.desc || nomeCat(x.tipo, x.cat))}</span>
    <strong>${x.tipo === "entrada" ? "+" : "−"} ${brl(x.valor)}</strong></button></li>`).join("")}</ul>` : `<p class="muted">Nenhum lançamento neste mês.</p>`;
}
function assinar() {
  offs.filter(Boolean).forEach(f => f()); const [a, b] = faixa();
  offs = [observarFin(a, b, x => { lanc = x; render(); }), observarContas(x => { contas = x; render(); }),
    observarMetas(x => { metas = x; render(); }), observarOrcamento(x => { lim = x; render(); })];
}
const passo = n => { ref = new Date(ref.getFullYear(), ref.getMonth() + n, 1); assinar(); };
$("#fin-ant").addEventListener("click", () => passo(-1)); $("#fin-prox").addEventListener("click", () => passo(1));
$("#fin-rotulo").addEventListener("click", () => { ref = new Date(); assinar(); });
export function iniciarFin() { ref = new Date(); assinar(); }
export function pararFin() { offs.filter(Boolean).forEach(f => f()); offs = []; lanc = contas = metas = []; lim = {}; }

$("#fin-contas").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const o = ocs.find(x => x.id === `c:${b.closest(".item")?.dataset.id.slice(2)}`) || ocs.find(x => x.id === b.closest(".item")?.dataset.id);
  if (!o) return; b.dataset.act === "toggle" ? pagarConta(o, !o.feito) : abrirConta(o.contaId);
});
$("#fin-lista").addEventListener("click", e => { const b = e.target.closest("[data-lanc]"); if (b) abrirLanc(lanc.find(x => x.id === b.dataset.lanc)); });
$("#fin-metas").addEventListener("click", e => { const b = e.target.closest("[data-meta]"); if (b) abrirMeta(metas.find(m => m.id === b.dataset.meta)); });
$("#fin-lancar").addEventListener("click", () => abrirLanc());
$("#fin-nova-conta").addEventListener("click", () => abrirConta());
$("#fin-nova-meta").addEventListener("click", () => abrirMeta());
$("#fin-orc").addEventListener("click", abrirOrc);

/* ---------- Lançamento rápido ---------- */
const ld = $("#lanc-dlg"), lf = $("#lanc-form"); let ledit = null, sent = "saida";
function pintarCats(sel) {
  $("#lanc-cats").innerHTML = (sent === "entrada" ? CATS_ENTRADA : CATS_SAIDA).map(([k, n]) =>
    `<label class="chip"><input type="radio" name="cat" value="${k}" required ${k === sel ? "checked" : ""}><span>${n}</span></label>`).join("");
}
function setSent(s, sel) { sent = s; document.querySelectorAll("[data-sent]").forEach(b => b.setAttribute("aria-pressed", b.dataset.sent === s)); pintarCats(sel); }
document.querySelectorAll("[data-sent]").forEach(b => b.addEventListener("click", () => setSent(b.dataset.sent)));
export function abrirLanc(item) {
  ledit = item?.id ? item : null; lf.reset(); setSent(item?.tipo || "saida", item?.cat);
  lf.valor.value = item ? paraCampo(item.valor) : ""; lf.desc.value = item?.desc || ""; lf.data.value = item?.data || iso(new Date());
  $("#lanc-erro").hidden = true; $("#lanc-excluir").hidden = !ledit; $("#lanc-h").textContent = ledit ? "Editar lançamento" : "Novo lançamento";
  ld.showModal(); lf.valor.focus();
}
lf.addEventListener("submit", e => {
  e.preventDefault(); const v = centavosDe(lf.valor);
  if (v <= 0) { $("#lanc-erro").hidden = false; lf.valor.focus(); return; }
  salvarFin(ledit?.id, { tipo: sent, valor: v, cat: lf.cat.value || "outros", desc: lf.desc.value.trim(), data: lf.data.value }); ld.close();
});
$("#lanc-cancelar").addEventListener("click", () => ld.close());
$("#lanc-excluir").addEventListener("click", () => { if (ledit && confirm("Excluir este lançamento?")) { removerFin(ledit.id); ld.close(); } });

/* ---------- Contas (a pagar / a receber) ---------- */
const cd = $("#conta-dlg"), cf = $("#conta-form"); let cedit = null, sentC = "pagar";
$("#conta-cat").innerHTML = `<optgroup label="Saídas">${CATS_SAIDA.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</optgroup>
  <optgroup label="Entradas">${CATS_ENTRADA.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</optgroup>`;
const setSentC = s => { sentC = s; document.querySelectorAll("[data-sentc]").forEach(b => b.setAttribute("aria-pressed", b.dataset.sentc === s)); };
document.querySelectorAll("[data-sentc]").forEach(b => b.addEventListener("click", () => setSentC(b.dataset.sentc)));
export function abrirConta(id, lista) {
  if (lista) contas = lista;
  cedit = contas.find(c => c.id === id) || null; const c = cedit; cf.reset(); setSentC(c?.sentido || "pagar");
  cf.titulo.value = c?.titulo || ""; cf.valor.value = c ? paraCampo(c.valor) : ""; cf.repete.checked = c ? c.repete : true;
  cf.data.value = c ? (c.repete ? c.inicio : c.data) || iso(new Date()) : iso(new Date());
  cf.cat.value = c?.cat || "outros"; cf.ativo.checked = c ? c.ativo !== false : true;
  $("#conta-erro").hidden = true; $("#conta-excluir").hidden = !c; $("#conta-h").textContent = c ? "Editar conta" : "Nova conta";
  cd.showModal(); cf.titulo.focus();
}
cf.addEventListener("submit", e => {
  e.preventDefault(); const v = centavosDe(cf.valor);
  if (v <= 0) { $("#conta-erro").hidden = false; cf.valor.focus(); return; }
  const dt = cf.data.value, base = { titulo: cf.titulo.value.trim(), valor: v, sentido: sentC, cat: cf.cat.value, repete: cf.repete.checked, ativo: cf.ativo.checked };
  salvarConta(cedit?.id, base.repete ? { ...base, dia: +dt.slice(8, 10), inicio: dt, data: null } : { ...base, data: dt, inicio: null }); cd.close();
});
$("#conta-cancelar").addEventListener("click", () => cd.close());
$("#conta-excluir").addEventListener("click", () => { if (cedit && confirm("Excluir esta conta? Os pagamentos já registrados continuam.")) { removerConta(cedit.id); cd.close(); } });

/* ---------- Limites por categoria ---------- */
const od = $("#orc-dlg"), of = $("#orc-form");
function abrirOrc() {
  $("#orc-campos").innerHTML = CATS_SAIDA.map(([k, n]) => `<label>${n}<input name="${k}" inputmode="decimal" placeholder="Sem limite" value="${lim[k] ? paraCampo(lim[k]) : ""}" autocomplete="off"></label>`).join("");
  od.showModal();
}
of.addEventListener("submit", e => {
  e.preventDefault(); const l = {};
  CATS_SAIDA.forEach(([k]) => { const v = parseValor(of.elements[k].value); if (v > 0) l[k] = v; });
  salvarOrcamento(l); od.close();
});
$("#orc-cancelar").addEventListener("click", () => od.close());

/* ---------- Metas ---------- */
const md = $("#meta-dlg"), mf = $("#meta-form"); let medit = null;
function abrirMeta(m) {
  medit = m || null; mf.reset(); mf.nome.value = m?.nome || ""; mf.alvo.value = m ? paraCampo(m.alvo) : ""; mf.guardado.value = m ? paraCampo(m.guardado) : "";
  $("#meta-excluir").hidden = !m; $("#meta-erro").hidden = true; md.showModal(); mf.nome.focus();
}
mf.addEventListener("submit", e => {
  e.preventDefault(); const alvo = parseValor(mf.alvo.value);
  if (alvo <= 0) { $("#meta-erro").hidden = false; mf.alvo.focus(); return; }
  salvarMeta(medit?.id, { nome: mf.nome.value.trim(), alvo, guardado: parseValor(mf.guardado.value) }); md.close();
});
$("#meta-cancelar").addEventListener("click", () => md.close());
$("#meta-excluir").addEventListener("click", () => { if (medit && confirm("Excluir esta meta?")) { removerMeta(medit.id); md.close(); } });
