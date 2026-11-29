// Finanças: funções puras (valores em CENTAVOS, inteiros)
export const CATS_SAIDA = [["moradia", "Moradia"], ["mercado", "Mercado"], ["transporte", "Transporte"], ["saude", "Saúde"],
  ["lazer", "Lazer"], ["estudos", "Estudos"], ["assinaturas", "Assinaturas"], ["outros", "Outros"]];
export const CATS_ENTRADA = [["salario", "Salário"], ["extra", "Extra"], ["outros", "Outros"]];
export const nomeCat = (tipo, k) => (tipo === "entrada" ? CATS_ENTRADA : CATS_SAIDA).find(c => c[0] === k)?.[1] || "Outros";
const R = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brl = c => R.format((c || 0) / 100);
export const paraCampo = c => String((c || 0) / 100).replace(".", ",");

// "12,50" · "12.50" · "1.250,00" · "1250" → centavos
export function parseValor(t) {
  let s = String(t).trim().replace(/[^\d.,]/g, ""); if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return Math.round(parseFloat(s) * 100) || 0;
}

// Contas: regra {titulo, valor, sentido, cat, repete, dia, inicio | data, ativo}. Paga = existe lançamento com ref "contaId_vencimento".
const p2 = n => String(n).padStart(2, "0");
export function ocorrenciasContas(contas, ini, fim, fin) {
  const pagos = new Set(fin.map(f => f.ref).filter(Boolean)), out = [];
  const [yi, mi] = ini.split("-").map(Number), [yf, mf] = fim.split("-").map(Number);
  for (const c of contas) {
    if (c.ativo === false) continue;
    const dts = [];
    if (!c.repete) { if (c.data) dts.push(c.data); }
    else for (let y = yi, m = mi; y < yf || (y === yf && m <= mf); m === 12 ? (y++, m = 1) : m++)
      dts.push(`${y}-${p2(m)}-${p2(Math.min(c.dia || 1, new Date(y, m, 0).getDate()))}`);
    for (const dt of dts) {
      if (dt < ini || dt > fim || (c.repete && c.inicio && dt < c.inicio)) continue;
      out.push({ id: `c:${c.id}:${dt}`, tipo: "conta", contaId: c.id, sentido: c.sentido, cat: c.cat, titulo: c.titulo, valor: c.valor,
        sub: `${c.sentido === "receber" ? "A receber" : "A pagar"} · ${brl(c.valor)}`, data: dt, hora: null, feito: pagos.has(`${c.id}_${dt}`) });
    }
  }
  return out;
}
