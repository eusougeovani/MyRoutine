import { iso, somarDias, inicioSemana } from "../../datas.js";
// itens: sessões de estudo ({data, min}). Se hoje ainda não teve foco, a sequência não "quebra": conta a partir de ontem.
export function calcular(itens, agora = new Date()) {
  const por = {}; itens.forEach(i => (por[i.data] = (por[i.data] || 0) + (i.min || 0)));
  const hoje = iso(agora);
  let d = por[hoje] ? agora : somarDias(agora, -1), seq = 0;
  while (por[iso(d)]) { seq++; d = somarDias(d, -1); }
  const i0 = inicioSemana(agora); let semana = 0;
  for (let n = 0; n < 7; n++) semana += por[iso(somarDias(i0, n))] || 0;
  const ultimos = Array.from({ length: 7 }, (_, n) => { const x = somarDias(agora, n - 6); return { d: x, min: por[iso(x)] || 0 }; });
  return { minHoje: por[hoje] || 0, seq, semana, ultimos };
}
