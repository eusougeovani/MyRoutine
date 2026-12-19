// Finanças (Koinos enxuto): resumo do mês, contas e saldos, cartões e faturas, contas fixas, guardados
import { obs, obsMovs, obsFaturas, obsOrcamento, salvarOrcamento, lerColecao, lerRec, salvarMov, excluirMov, compraCartao, criarConta, atualizarConta,
  salvarRec, removerRec, baixarRec, desfazerBaixa, salvarMeta, removerMeta, movsDoGrupo, salvarParcelas, excluirParcelas } from "./fin-dados.js";
import { iso, deIso } from "../../datas.js";
import { CATS_SAIDA, CATS_ENTRADA, nomeCat, brl, parseValor, parseSaldo, paraCampo, ocorrenciasRec, ocorrenciasFaturas, resumoMes, porCategoria, somarMes, mesFatura, mesLabel } from "./fin-base.js";
import { itemHTML, esc } from "../../lista.js";
import { estado as E } from "./fin-estado.js";
import { aviso } from "../../avisos.js";
import { abrirPagamento } from "./fin-pagar.js";
import { iniciarCartoes, pararCartoes, renderCartoes, abrirFatura, recarregarFatura } from "./fin-cartoes.js";

const $ = (s, r = document) => r.querySelector(s);
const dm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
let ref = new Date(), movsR = [], fatR = [], offs = [], offMes = [], ocs = [], movsMes = [];
const faixa = () => [iso(new Date(ref.getFullYear(), ref.getMonth(), 1)), iso(new Date(ref.getFullYear(), ref.getMonth() + 1, 0))];
const mesRef = () => faixa()[0].slice(0, 7);
const nomeConta = id => E.contas.find(c => c.id === id)?.nome || "—";
const nomeCartao = id => E.cartoes.find(c => c.id === id)?.nome || "Cartão";
const kpi = (v, t) => `<div class="kpi"><strong>${v}</strong><span>${t}</span></div>`;

/* ---------- Abas ---------- */
function aba(n) {
  ["resumo", "contas", "cartoes", "guardados"].forEach(x => ($("#fa-" + x).hidden = x !== n));
  document.querySelectorAll("[data-fa]").forEach(b => b.setAttribute("aria-pressed", b.dataset.fa === n));
}
document.querySelectorAll("[data-fa]").forEach(b => b.addEventListener("click", () => aba(b.dataset.fa)));
aba("resumo");

/* ---------- Dados ---------- */
function assinarMes() {
  offMes.forEach(f => f()); const [, b] = faixa(), m = mesRef(), ant = iso(new Date(ref.getFullYear(), ref.getMonth() - 1, 1));
  offMes = [obsMovs(ant, b, x => { movsR = x; render(); }), obsFaturas(somarMes(m, -1), m, x => { fatR = x; render(); })];
}
export function iniciarFin() {
  ref = new Date(); assinarMes();
  offs = [obs("fcontas", x => { E.contas = x; render(); renderCartoes(); }), obs("fcartoes", x => { E.cartoes = x; render(); renderCartoes(); }),
    obs("frec", x => { E.recs = x; render(); }), obs("fmetas", x => { E.metas = x; renderMetas(); }), obsOrcamento(x => { E.lim = x; render(); })];
  iniciarCartoes({ editar: m => abrirMov(m) });
}
export function pararFin() { [...offs, ...offMes].forEach(f => f()); offs = []; offMes = []; pararCartoes(); Object.assign(E, { contas: [], cartoes: [], recs: [], metas: [], lim: {} }); movsR = fatR = []; }
// Quando uma tela abre este módulo de fora (Hoje/Calendário), os dados podem não estar carregados
async function garantir() {
  if (offs.length || E.contas.length) return;
  [E.contas, E.cartoes, E.recs] = await Promise.all([lerColecao("fcontas"), lerColecao("fcartoes"), lerColecao("frec")]);
}

/* ---------- Resumo + Contas ---------- */
const FREQ = { semanal: "Toda semana", anual: "Todo ano", unica: "Uma vez" };
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
function descRec(r) {
  const q = r.freq === "mensal" ? `Todo mês, dia ${r.dia}` : r.freq === "semanal" ? `Toda ${DIAS[r.dow]}` : r.freq === "anual" ? `Todo ano, ${dm(r.inicio || "0000-00-00")}` : `Dia ${dm(r.data || "0000-00-00")}`;
  return `${q} · ${brl(r.valor)}${r.ativo === false ? " · pausada" : ""}`;
}
function render() {
  const [a, b] = faixa(); movsMes = movsR.filter(m => m.data >= a); const ant = movsR.filter(m => m.data < a);
  const r = resumoMes(movsMes), ra = resumoMes(ant);
  $("#fin-rotulo").textContent = mesLabel(mesRef());
  $("#fin-resumo").innerHTML = kpi(brl(r.ent), "entrou") + kpi(brl(r.sai), "saiu") + kpi(brl(r.saldo), "sobrou no mês");
  const t = []; if (r.poup !== null) t.push(r.poup >= 0 ? `Sobrou ${r.poup}% do que entrou.` : "Saiu mais do que entrou neste mês.");
  if (ra.sai) { const d = r.sai - ra.sai; t.push(d === 0 ? "Gasto igual ao mês passado." : `Gasto ${brl(Math.abs(d))} ${d > 0 ? "acima" : "abaixo"} do mês passado.`); }
  $("#fin-poup").textContent = t.join(" ");

  ocs = [...ocorrenciasRec(E.recs, a, b, movsMes), ...ocorrenciasFaturas(E.cartoes, fatR, a, b)].sort((x, y) => x.data.localeCompare(y.data));
  $("#fin-contas").innerHTML = ocs.length ? `<ul class="itens">${ocs.map(itemHTML).join("")}</ul>` : `<p class="muted">Nada a pagar ou receber neste mês.</p>`;

  const por = porCategoria(movsMes), max = Math.max(1, ...Object.values(por));
  $("#fin-cats").innerHTML = CATS_SAIDA.filter(([k]) => por[k] || E.lim[k]).map(([k, n]) => {
    const tt = por[k] || 0, L = E.lim[k], pct = Math.min(100, Math.round(tt / (L || max) * 100));
    const nota = L ? (tt <= L ? `Resta ${brl(L - tt)} de ${brl(L)}` : `Passou ${brl(tt - L)} do limite de ${brl(L)}`) : "";
    return `<div class="catlin"><div class="catlin__t"><strong>${n}</strong><span>${brl(tt)}</span></div><div class="prog"><i style="width:${pct}%"></i></div>${nota ? `<p class="muted">${nota}</p>` : ""}</div>`;
  }).join("") || `<p class="muted">Sem gastos neste mês.</p>`;

  const l = [...movsMes].sort((x, y) => y.data.localeCompare(x.data));
  $("#fin-lista").innerHTML = l.length ? `<ul class="itens">${l.map(m => {
    const tit = m.tipo === "transf" ? `${esc(nomeConta(m.conta))} → ${esc(nomeConta(m.destino))}` : esc(m.desc || nomeCat(m.tipo, m.cat));
    const ex = m.cartao ? ` · ${esc(nomeCartao(m.cartao))}${m.parcela ? ` ${m.parcela}/${m.de}` : ""}` : "";
    return `<li><button class="lin" data-mov="${m.id}"><span class="muted">${dm(m.data)}</span><span class="lin__d">${tit}${ex}</span>
      <strong>${m.tipo === "entrada" ? "+" : m.tipo === "saida" ? "−" : "↔"} ${brl(m.valor)}</strong></button></li>`;
  }).join("")}</ul>` : `<p class="muted">Nenhum lançamento neste mês.</p>`;

  const ativas = E.contas.filter(c => c.ativa !== false);
  $("#fin-saldos").innerHTML = ativas.length ? `<div class="kpis kpis--2">${kpi(brl(ativas.reduce((s, c) => s + c.saldo, 0)), "saldo total")}${kpi(String(ativas.length), ativas.length === 1 ? "conta" : "contas")}</div>
    <div class="itens">${ativas.map(c => `<button class="cartao" data-conta="${c.id}"><div class="catlin__t"><strong>${esc(c.nome)}</strong><span>${brl(c.saldo)}</span></div><span class="muted">${{ corrente: "Conta corrente", poupanca: "Poupança", carteira: "Carteira", investimento: "Investimento" }[c.tipo] || ""}</span></button>`).join("")}</div>`
    : `<p class="muted">Crie a primeira conta (ou carteira) para começar a lançar.</p>`;
  $("#fin-fixas").innerHTML = E.recs.length ? `<div class="itens">${E.recs.map(r => `<button class="cartao" data-rec="${r.id}"><div class="catlin__t"><strong>${esc(r.titulo)}</strong><span>${r.sentido === "receber" ? "a receber" : "a pagar"}</span></div><span class="muted">${descRec(r)}</span></button>`).join("")}</div>` : `<p class="muted">Nenhuma conta fixa ainda.</p>`;
}
const passo = n => { ref = new Date(ref.getFullYear(), ref.getMonth() + n, 1); assinarMes(); };
$("#fin-ant").addEventListener("click", () => passo(-1)); $("#fin-prox").addEventListener("click", () => passo(1));
$("#fin-rotulo").addEventListener("click", () => { ref = new Date(); assinarMes(); });
$("#fin-contas").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const it = ocs.find(x => x.id === b.closest(".item")?.dataset.id); if (it) b.dataset.act === "toggle" ? baixarItem(it) : editarItem(it);
});
$("#fin-lista").addEventListener("click", e => { const b = e.target.closest("[data-mov]"); if (b) abrirMov(movsMes.find(m => m.id === b.dataset.mov)); });
$("#fin-saldos").addEventListener("click", e => { const b = e.target.closest("[data-conta]"); if (b) abrirConta(E.contas.find(c => c.id === b.dataset.conta)); });
$("#fin-fixas").addEventListener("click", e => { const b = e.target.closest("[data-rec]"); if (b) abrirRec(E.recs.find(r => r.id === b.dataset.rec)); });
$("#fin-lancar").addEventListener("click", () => abrirMov(null));
$("#fin-compra").addEventListener("click", () => abrirMov(null, "saida", true));
$("#fin-transf").addEventListener("click", () => abrirMov(null, "transf"));
$("#fin-nova-conta").addEventListener("click", () => abrirConta());
$("#fin-nova-fixa").addEventListener("click", () => abrirRec());

/* ---------- Pagar/receber contas fixas e faturas (também chamado pelo Hoje e pelo Calendário) ---------- */
export async function baixarItem(item) {
  await garantir();
  if (item.fatura) return abrirFatura(item.cartaoId, item.mes);
  if (item.feito) { if (confirm("Desfazer este pagamento?")) desfazerBaixa(item); return; }
  abrirPagamento({ titulo: item.titulo, sub: item.sentido === "receber" ? "Registrar recebimento" : "Registrar pagamento", valor: item.valor, contas: E.contas, confirmar: (v, d, c) => baixarRec(item, v, d, c) });
}
export async function editarItem(item) {
  await garantir();
  if (item.fatura) return abrirFatura(item.cartaoId, item.mes);
  const r = E.recs.find(x => x.id === item.recId) || await lerRec(item.recId); if (r) abrirRec(r);
}

/* ---------- Lançamento: saiu, entrou, transferência, compra no cartão ---------- */
const md = $("#mov-dlg"), mf = $("#mov-form"); let medit = null, mt = "saida";
function pintarCats(sel) {
  $("#mov-cats").innerHTML = (mt === "entrada" ? CATS_ENTRADA : CATS_SAIDA).map(([k, n]) => `<label class="chip"><input type="radio" name="cat" value="${k}" ${k === sel ? "checked" : ""}><span>${n}</span></label>`).join("");
}
function pintarForma(sel) {
  const oc = E.contas.filter(c => c.ativa !== false).map(c => `<option value="c:${c.id}">${esc(c.nome)}</option>`).join("");
  const ok = E.cartoes.filter(c => c.ativo !== false).map(c => `<option value="k:${c.id}">${esc(c.nome)} (crédito)</option>`).join("");
  mf.forma.innerHTML = (oc ? `<optgroup label="Conta">${oc}</optgroup>` : "") + (mt === "saida" && ok ? `<optgroup label="Cartão de crédito">${ok}</optgroup>` : "");
  mf.destino.innerHTML = oc; if (sel) mf.forma.value = sel;
}
const atualizarParc = () => ($("#mov-parc-l").hidden = !(mt === "saida" && mf.forma.value.startsWith("k:") && !medit));
function setMt(t, cat, sel) {
  mt = t; document.querySelectorAll("[data-mt]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mt === t));
  $("#mov-forma-t").textContent = { saida: "Pagou com", entrada: "Entrou em", transf: "De" }[t];
  $("#mov-destino-l").hidden = t !== "transf"; $("#mov-cats-f").hidden = t === "transf"; pintarCats(cat); pintarForma(sel); atualizarParc();
}
document.querySelectorAll("[data-mt]").forEach(b => b.addEventListener("click", () => setMt(b.dataset.mt)));
mf.forma.addEventListener("change", atualizarParc);
export function abrirMov(m, tipo = "saida", cartao = false) {
  if (!E.contas.some(c => c.ativa !== false)) { if (confirm("Para lançar, primeiro crie uma conta ou carteira (aba Contas). Ir para lá?")) aba("contas"); return; }
  medit = m?.id ? m : null; mf.reset(); const k = cartao && E.cartoes.find(c => c.ativo !== false);
  setMt(m?.tipo || tipo, m?.cat, m ? (m.cartao ? `k:${m.cartao}` : `c:${m.conta}`) : k ? `k:${k.id}` : undefined); atualizarParc();
  mf.valor.value = m ? paraCampo(m.valor) : ""; mf.desc.value = m?.desc || ""; mf.data.value = m?.data || iso(new Date()); mf.parc.value = 1;
  if (m?.destino) mf.destino.value = m.destino;
  const temSeg = !!(medit?.grupo && medit.parcela < medit.de); $("#mov-grupo-l").hidden = !temSeg; mf.ate.checked = false;
  if (temSeg) $("#mov-grupo-t").textContent = ` Aplicar também às parcelas seguintes (${medit.parcela + 1} a ${medit.de})`;
  $("#mov-erro").hidden = true; $("#mov-excluir").hidden = !medit; $("#mov-h").textContent = medit ? "Editar lançamento" : "Novo lançamento";
  md.showModal(); mf.valor.focus();
}
export async function abrirLanc() { await garantir(); abrirMov(null); }
mf.addEventListener("submit", async e => {
  e.preventDefault(); const v = parseValor(mf.valor.value), erro = msg => { $("#mov-erro").textContent = msg; $("#mov-erro").hidden = false; };
  if (v <= 0) return erro("Digite um valor maior que zero.");
  const forma = mf.forma.value; if (!forma) return erro("Escolha a conta.");
  if (mt === "transf" && forma.slice(2) === mf.destino.value) return erro("Escolha duas contas diferentes.");
  const data = mf.data.value, desc = mf.desc.value.trim(), k = forma.startsWith("k:") ? E.cartoes.find(c => c.id === forma.slice(2)) : null;
  const base = { tipo: mt, valor: v, data, desc };
  if (mt !== "transf") base.cat = mf.cat.value || "outros";
  if (k) { base.cartao = k.id; base.fatura = mesFatura(data, k.fechamento); } else base.conta = forma.slice(2);
  if (mt === "transf") base.destino = mf.destino.value;
  md.close(); aviso(medit ? "Lançamento atualizado ✓" : mt === "transf" ? "Transferência registrada ✓" : "Lançamento salvo ✓");
  if (medit) {
    const extra = {}; for (const c of ["ref", "pagoEm", "pagaFat", "parcela", "de", "grupo"]) if (medit[c] != null) extra[c] = medit[c];
    const novo = { ...base, ...extra };
    if (medit.grupo && mf.ate.checked) { const seg = (await movsDoGrupo(medit.grupo)).filter(m => m.parcela > medit.parcela); await salvarParcelas(medit, novo, seg, { valor: v, cat: base.cat, desc }); }
    else await salvarMov(medit.id, novo, medit);
    recarregarFatura();
  } else if (k) await compraCartao({ valor: v, data, cat: base.cat, desc }, k, Math.min(24, Math.max(1, +mf.parc.value || 1)));
  else await salvarMov(null, base, null);
});
$("#mov-cancelar").addEventListener("click", () => md.close());
$("#mov-excluir").addEventListener("click", async () => {
  if (!medit) return;
  if (medit.pagaFat) return alert("Para desfazer o pagamento de uma fatura, use a tela da fatura (aba Cartões).");
  const todas = !!(medit.grupo && mf.ate.checked);
  if (!confirm(todas ? "Excluir esta parcela e as seguintes?" : medit.parcela ? "Excluir só esta parcela?" : "Excluir este lançamento?")) return;
  md.close();
  if (todas) await excluirParcelas([medit, ...(await movsDoGrupo(medit.grupo)).filter(m => m.parcela > medit.parcela)]); else await excluirMov(medit);
  recarregarFatura();
});

/* ---------- Conta (carteira) ---------- */
const bd = $("#cb-dlg"), bf = $("#cb-form"); let bedit = null;
function abrirConta(c) {
  bedit = c || null; bf.reset(); bf.nome.value = c?.nome || ""; bf.tipo.value = c?.tipo || "corrente";
  $("#cb-saldo-l").hidden = !!c; $("#cb-info").hidden = !c; $("#cb-info").textContent = c ? `Saldo atual: ${brl(c.saldo)}` : "";
  $("#cb-arquivar").hidden = !c; $("#cb-h").textContent = c ? "Editar conta" : "Nova conta"; bd.showModal(); bf.nome.focus();
}
bf.addEventListener("submit", e => {
  e.preventDefault(); const nome = bf.nome.value.trim();
  if (bedit) atualizarConta(bedit.id, { nome, tipo: bf.tipo.value }); else criarConta({ nome, tipo: bf.tipo.value, saldoInicial: parseSaldo(bf.saldo.value) });
  bd.close();
});
$("#cb-cancelar").addEventListener("click", () => bd.close());
$("#cb-arquivar").addEventListener("click", () => { if (bedit && confirm("Arquivar esta conta? Ela some das listas, mas o histórico continua.")) { atualizarConta(bedit.id, { ativa: false }); bd.close(); } });

/* ---------- Conta fixa / recorrente ---------- */
const rd = $("#rec-dlg"), rf = $("#rec-form"); let redit = null, rs = "pagar";
$("#rec-cat").innerHTML = `<optgroup label="Saídas">${CATS_SAIDA.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</optgroup><optgroup label="Entradas">${CATS_ENTRADA.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</optgroup>`;
const setRs = s => { rs = s; document.querySelectorAll("[data-rs]").forEach(b => b.setAttribute("aria-pressed", b.dataset.rs === s)); };
document.querySelectorAll("[data-rs]").forEach(b => b.addEventListener("click", () => setRs(b.dataset.rs)));
const rotuloData = () => ($("#rec-data-t").textContent = rf.freq.value === "unica" ? "Vence em" : rf.freq.value === "mensal" ? "Primeiro vencimento" : "Começa em");
rf.freq.addEventListener("change", rotuloData);
function abrirRec(r) {
  redit = r || null; rf.reset(); setRs(r?.sentido || "pagar"); rf.titulo.value = r?.titulo || ""; rf.valor.value = r ? paraCampo(r.valor) : "";
  rf.freq.value = r?.freq || "mensal"; rf.data.value = (r ? (r.freq === "unica" ? r.data : r.inicio) : "") || iso(new Date()); rf.cat.value = r?.cat || "outros";
  rf.ativo.checked = r ? r.ativo !== false : true; rotuloData(); $("#rec-erro").hidden = true; $("#rec-excluir").hidden = !r; $("#rec-h").textContent = r ? "Editar conta fixa" : "Nova conta fixa";
  rd.showModal(); rf.titulo.focus();
}
rf.addEventListener("submit", e => {
  e.preventDefault(); const v = parseValor(rf.valor.value); if (v <= 0) { $("#rec-erro").hidden = false; return; }
  const dt = rf.data.value, f = rf.freq.value;
  const dados = { titulo: rf.titulo.value.trim(), valor: v, sentido: rs, cat: rf.cat.value, freq: f, ativo: rf.ativo.checked, dia: null, dow: null, inicio: null, data: null };
  if (f === "unica") dados.data = dt; else dados.inicio = dt;
  if (f === "mensal") dados.dia = +dt.slice(8, 10); if (f === "semanal") dados.dow = deIso(dt).getDay();
  salvarRec(redit?.id, dados); rd.close();
});
$("#rec-cancelar").addEventListener("click", () => rd.close());
$("#rec-excluir").addEventListener("click", () => { if (redit && confirm("Excluir esta conta fixa? Os pagamentos já registrados continuam.")) { removerRec(redit.id); rd.close(); } });

/* ---------- Limites por categoria ---------- */
const od = $("#orc-dlg"), of = $("#orc-form");
$("#fin-orc").addEventListener("click", () => {
  $("#orc-campos").innerHTML = CATS_SAIDA.map(([k, n]) => `<label>${n}<input name="${k}" inputmode="decimal" placeholder="Sem limite" value="${E.lim[k] ? paraCampo(E.lim[k]) : ""}" autocomplete="off"></label>`).join(""); od.showModal();
});
of.addEventListener("submit", e => { e.preventDefault(); const l = {}; CATS_SAIDA.forEach(([k]) => { const v = parseValor(of.elements[k].value); if (v > 0) l[k] = v; }); salvarOrcamento(l); od.close(); });
$("#orc-cancelar").addEventListener("click", () => od.close());

/* ---------- Guardados (metas e cofres juntos) ---------- */
const gd = $("#meta-dlg"), gf = $("#meta-form"); let gedit = null;
function renderMetas() {
  $("#fin-metas").innerHTML = E.metas.length ? E.metas.map(m => { const pct = m.alvo > 0 ? Math.min(100, Math.round(m.guardado / m.alvo * 100)) : null;
    return `<button class="cartao" data-meta="${m.id}"><div class="catlin__t"><strong>${esc(m.nome)}</strong><span>${pct === null ? brl(m.guardado) : pct + "%"}</span></div>
      ${pct === null ? "" : `<div class="prog"><i style="width:${pct}%"></i></div><span class="muted">${brl(m.guardado)} de ${brl(m.alvo)}</span>`}</button>`; }).join("") : `<p class="muted">Nenhum guardado ainda.</p>`;
}
$("#fin-metas").addEventListener("click", e => { const b = e.target.closest("[data-meta]"); if (b) abrirMeta(E.metas.find(m => m.id === b.dataset.meta)); });
$("#fin-nova-meta").addEventListener("click", () => abrirMeta());
function abrirMeta(m) {
  gedit = m || null; gf.reset(); gf.nome.value = m?.nome || ""; gf.alvo.value = m?.alvo ? paraCampo(m.alvo) : ""; gf.guardado.value = m ? paraCampo(m.guardado) : "";
  $("#meta-excluir").hidden = !m; gd.showModal(); gf.nome.focus();
}
gf.addEventListener("submit", e => { e.preventDefault(); salvarMeta(gedit?.id, { nome: gf.nome.value.trim(), alvo: parseValor(gf.alvo.value), guardado: parseValor(gf.guardado.value) }); gd.close(); });
$("#meta-cancelar").addEventListener("click", () => gd.close());
$("#meta-excluir").addEventListener("click", () => { if (gedit && confirm("Excluir este guardado?")) { removerMeta(gedit.id); gd.close(); } });

export async function abrirLancamento(m) { await garantir(); abrirMov(m); }
export function aoMostrar() { const a = sessionStorage.getItem("mr.faba"); if (a) { sessionStorage.removeItem("mr.faba"); aba(a); } }   // a busca e o Hoje podem pedir uma aba
