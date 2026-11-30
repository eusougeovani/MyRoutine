// Cartões de crédito: fatura aberta, compras da fatura, pagar/desfazer
import { obsFaturas, movsDaFatura, lerFatura, salvarCartaoCredito, pagarFatura, desfazerFatura } from "./fin-dados.js";
import { iso } from "../../datas.js";
import { brl, paraCampo, parseValor, mesFatura, vencFatura, somarMes, mesLabel, nomeCat } from "./fin-base.js";
import { esc } from "../../lista.js";
import { estado as E } from "./fin-estado.js";
import { abrirPagamento } from "./fin-pagar.js";

const $ = (s, r = document) => r.querySelector(s);
const dm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
let fats = [], off = null, api = { editar: () => {} };

export function iniciarCartoes(a) { api = a; const m = iso(new Date()).slice(0, 7); off = obsFaturas(somarMes(m, -2), somarMes(m, 2), x => { fats = x; renderCartoes(); }); }
export function pararCartoes() { off?.(); off = null; fats = []; }
export function renderCartoes() {
  const hoje = iso(new Date());
  $("#fin-cartoes").innerHTML = E.cartoes.filter(c => c.ativo !== false).map(c => {
    const aberta = mesFatura(hoje, c.fechamento), fa = fats.find(f => f.cartao === c.id && f.mes === aberta);
    const pend = fats.filter(f => f.cartao === c.id && f.total > 0 && !f.pagaEm), usado = pend.reduce((s, f) => s + f.total, 0);
    const atrasada = pend.find(f => f.mes < aberta);
    return `<button class="cartao" data-cartao="${c.id}"><div class="catlin__t"><strong>${esc(c.nome)}</strong><span>${brl(fa?.total || 0)}</span></div>
      <span class="muted">Fatura de ${mesLabel(aberta)} · vence ${dm(vencFatura(aberta, c.fechamento, c.vencimento))}</span>
      ${atrasada ? `<span class="muted">A fatura de ${mesLabel(atrasada.mes)} ainda está em aberto</span>` : ""}
      ${c.limite ? `<div class="prog"><i style="width:${Math.min(100, Math.round(usado / c.limite * 100))}%"></i></div><span class="muted">Em aberto: ${brl(usado)} de ${brl(c.limite)}</span>` : ""}</button>`;
  }).join("") || `<p class="muted">Nenhum cartão ainda.</p>`;
}
$("#fin-cartoes").addEventListener("click", e => { const b = e.target.closest("[data-cartao]"); if (b) abrirFatura(b.dataset.cartao); });

/* ---------- Fatura ---------- */
const fd = $("#fat-dlg"); let fc = null, fmes = "", ftotal = 0, fpaga = false, fmovs = [];
export async function abrirFatura(cartaoId, mes) {
  fc = E.cartoes.find(c => c.id === cartaoId); if (!fc) return;
  fmes = mes || mesFatura(iso(new Date()), fc.fechamento); if (!fd.open) fd.showModal(); await carregar();
}
async function carregar() {
  const [movs, fat] = await Promise.all([movsDaFatura(fmes), lerFatura(fc.id, fmes)]);
  fmovs = movs.filter(m => m.cartao === fc.id).sort((a, b) => a.data.localeCompare(b.data));
  ftotal = fmovs.reduce((s, m) => s + m.valor, 0); fpaga = !!fat?.pagaEm;
  $("#fat-h").textContent = fc.nome; $("#fat-mes").textContent = mesLabel(fmes); $("#fat-total").textContent = brl(ftotal);
  $("#fat-status").textContent = fpaga ? `Paga em ${dm(fat.pagaEm)}` : `Vence ${dm(vencFatura(fmes, fc.fechamento, fc.vencimento))}`;
  $("#fat-lista").innerHTML = fmovs.length ? fmovs.map(m => `<button class="lin" data-m="${m.id}"><span class="muted">${dm(m.data)}</span>
    <span class="lin__d">${esc(m.desc || nomeCat("saida", m.cat))}${m.parcela ? ` ${m.parcela}/${m.de}` : ""}</span><strong>${brl(m.valor)}</strong></button>`).join("")
    : `<p class="muted">Sem compras nesta fatura.</p>`;
  $("#fat-pagar").hidden = fpaga || ftotal <= 0; $("#fat-desfazer").hidden = !fpaga;
}
export const recarregarFatura = () => { if (fd.open && fc) carregar().catch(() => {}); };
$("#fat-ant").addEventListener("click", () => { fmes = somarMes(fmes, -1); carregar(); });
$("#fat-prox").addEventListener("click", () => { fmes = somarMes(fmes, 1); carregar(); });
$("#fat-fechar").addEventListener("click", () => fd.close());
$("#fat-lista").addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (b) api.editar(fmovs.find(m => m.id === b.dataset.m)); });
$("#fat-editar").addEventListener("click", () => abrirCartaoForm(fc));
$("#fat-pagar").addEventListener("click", () => abrirPagamento({ titulo: `Fatura ${fc.nome}`, sub: mesLabel(fmes), valor: ftotal, contas: E.contas,
  confirmar: async (v, d, c) => { await pagarFatura(fc, fmes, c, v, d); carregar(); } }));
$("#fat-desfazer").addEventListener("click", async () => { if (confirm("Desfazer o pagamento desta fatura?")) { await desfazerFatura(fc.id, fmes); carregar(); } });

/* ---------- Cadastro do cartão ---------- */
const cd = $("#cr-dlg"), cf = $("#cr-form"); let cedit = null;
export function abrirCartaoForm(c) {
  cedit = c || null; cf.reset(); cf.nome.value = c?.nome || ""; cf.limite.value = c?.limite ? paraCampo(c.limite) : "";
  cf.fechamento.value = c?.fechamento || ""; cf.vencimento.value = c?.vencimento || "";
  $("#cr-h").textContent = c ? "Editar cartão" : "Novo cartão"; $("#cr-arquivar").hidden = !c; cd.showModal(); cf.nome.focus();
}
cf.addEventListener("submit", e => {
  e.preventDefault();
  salvarCartaoCredito(cedit?.id, { nome: cf.nome.value.trim(), limite: parseValor(cf.limite.value),
    fechamento: Math.min(28, Math.max(1, +cf.fechamento.value || 1)), vencimento: Math.min(31, Math.max(1, +cf.vencimento.value || 1)) });
  cd.close();
});
$("#cr-cancelar").addEventListener("click", () => cd.close());
$("#cr-arquivar").addEventListener("click", () => { if (cedit && confirm("Arquivar este cartão? As faturas e compras continuam guardadas.")) { salvarCartaoCredito(cedit.id, { ativo: false }); cd.close(); fd.close(); } });
$("#fin-novo-cartao").addEventListener("click", () => abrirCartaoForm());
