// Finanças (Koinos enxuto) — funções puras. Valores em CENTAVOS (inteiros).
import { iso, deIso, somarDias } from "../../datas.js";

export const CATS_SAIDA = [["moradia", "Moradia"], ["mercado", "Mercado"], ["transporte", "Transporte"], ["saude", "Saúde"],
  ["lazer", "Lazer"], ["estudos", "Estudos"], ["assinaturas", "Assinaturas"], ["outros", "Outros"]];
export const CATS_ENTRADA = [["salario", "Salário"], ["extra", "Extra"], ["outros", "Outros"]];
export const nomeCat = (tipo, k) => k === "fatura" ? "Fatura do cartão" : (tipo === "entrada" ? CATS_ENTRADA : CATS_SAIDA).find(c => c[0] === k)?.[1] || "Outros";
const R = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brl = c => R.format((c || 0) / 100);
export const paraCampo = c => ((c || 0) / 100).toFixed(2).replace(".", ",");   // sempre com duas casas: 99,90
// "12,50" · "12.50" · "1.250,00" · "1250" → centavos (sinal tratado em parseSaldo)
export function parseValor(t) {
  let s = String(t).trim().replace(/[^\d.,]/g, ""); if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return Math.round(parseFloat(s) * 100) || 0;
}
export const parseSaldo = t => (/^\s*-/.test(String(t)) ? -1 : 1) * parseValor(t);

/* ---------- Meses, faturas e parcelas ---------- */
const p2 = n => String(n).padStart(2, "0");
export const somarMes = (mes, n) => { const [y, m] = mes.split("-").map(Number), t = y * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${p2(t % 12 + 1)}`; };
export const diaNoMes = (mes, dia) => { const [y, m] = mes.split("-").map(Number); return `${mes}-${p2(Math.min(dia, new Date(y, m, 0).getDate()))}`; };
// Compra depois do fechamento cai na fatura do mês seguinte
export const mesFatura = (data, fech) => (+data.slice(8, 10) > fech ? somarMes(data.slice(0, 7), 1) : data.slice(0, 7));
// Vencimento depois do fechamento = mesmo mês; antes = mês seguinte
export const vencFatura = (mes, fech, venc) => diaNoMes(venc > fech ? mes : somarMes(mes, 1), venc);
export const parcelar = (valor, n) => { const b = Math.floor(valor / n); return Array.from({ length: n }, (_, i) => b + (i === 0 ? valor - b * n : 0)); };
export const mesLabel = mes => new Date(+mes.slice(0, 4), +mes.slice(5, 7) - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

/* ---------- Contas a pagar/receber (fixas) e faturas viram itens do calendário ---------- */
export function ocorrenciasRec(recs, ini, fim, movs) {
  const pagos = new Set(movs.map(m => m.ref).filter(Boolean)), out = [];
  const push = (r, dt) => {
    if (dt < ini || dt > fim || (r.inicio && dt < r.inicio)) return;
    out.push({ id: `c:${r.id}:${dt}`, tipo: "conta", recId: r.id, sentido: r.sentido, cat: r.cat, titulo: r.titulo, valor: r.valor,
      sub: `${r.sentido === "receber" ? "A receber" : "A pagar"} · ${brl(r.valor)}`, data: dt, hora: null, feito: pagos.has(`${r.id}_${dt}`) });
  };
  for (const r of recs) {
    if (r.ativo === false) continue;
    if (r.freq === "unica") { if (r.data) push(r, r.data); }
    else if (r.freq === "mensal") for (let m = ini.slice(0, 7); m <= fim.slice(0, 7); m = somarMes(m, 1)) push(r, diaNoMes(m, r.dia || 1));
    else if (r.freq === "anual") { const [, mm, dd] = (r.inicio || "").split("-"); if (mm) for (let y = +ini.slice(0, 4); y <= +fim.slice(0, 4); y++) push(r, diaNoMes(`${y}-${mm}`, +dd)); }
    else if (r.freq === "semanal") for (let d = deIso(ini); iso(d) <= fim; d = somarDias(d, 1)) if (d.getDay() === r.dow) push(r, iso(d));
  }
  return out;
}
export function ocorrenciasFaturas(cartoes, faturas, ini, fim) {
  const out = [];
  for (const f of faturas) {
    const c = cartoes.find(x => x.id === f.cartao); if (!c || !(f.total > 0)) continue;
    const dt = vencFatura(f.mes, c.fechamento, c.vencimento); if (dt < ini || dt > fim) continue;
    out.push({ id: `f:${c.id}:${f.mes}`, tipo: "conta", fatura: true, cartaoId: c.id, mes: f.mes, sentido: "pagar", cat: "fatura", titulo: `Fatura ${c.nome}`,
      valor: f.total, sub: `A pagar · ${brl(f.total)}`, data: dt, hora: null, feito: !!f.pagaEm });
  }
  return out;
}

/* ---------- Saldos e resumos ---------- */
// Só movimentos em CONTA mexem no saldo; compra no cartão só pesa quando a fatura é paga
export function efeitoSaldo(m) {
  if (!m) return {}; const v = m.valor;
  if (m.tipo === "entrada") return m.conta ? { [m.conta]: v } : {};
  if (m.tipo === "saida") return m.conta ? { [m.conta]: -v } : {};
  if (m.tipo === "transf") { const o = {}; if (m.conta) o[m.conta] = -v; if (m.destino) o[m.destino] = (o[m.destino] || 0) + v; return o; }
  return {};
}
const soma = l => l.reduce((s, m) => s + m.valor, 0), gasto = m => m.tipo === "saida" && !m.pagaFat;   // pagar a fatura não é gasto novo
export function resumoMes(movs) {
  const ent = soma(movs.filter(m => m.tipo === "entrada")), sai = soma(movs.filter(gasto));
  return { ent, sai, saldo: ent - sai, poup: ent > 0 ? Math.round((ent - sai) / ent * 100) : null };
}
export function porCategoria(movs) { const g = {}; movs.filter(gasto).forEach(m => (g[m.cat || "outros"] = (g[m.cat || "outros"] || 0) + m.valor)); return g; }
