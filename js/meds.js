import { iso, deIso, somarDias } from "./datas.js";

// Regra do remédio: { nome, dose, horarios:["08:00"], dias:[0..6], inicio, fim|null, ativo }
// As ocorrências são calculadas na hora (nada é gravado antes de ela marcar "tomei").
export function ocorrencias(meds, ini, fim, logs) {
  const feitos = new Set(logs.map(l => `${l.medId}|${l.data}|${l.hora}`)), out = [];
  for (let d = deIso(ini); iso(d) <= fim; d = somarDias(d, 1)) {
    const k = iso(d);
    for (const m of meds) {
      if (m.ativo === false || k < (m.inicio || "0000") || (m.fim && k > m.fim)) continue;
      if (m.dias?.length && !m.dias.includes(d.getDay())) continue;
      for (const h of m.horarios || [])
        out.push({ id: `m:${m.id}:${k}:${h}`, tipo: "remedio", cat: m.cat || "remedio", medId: m.id, titulo: m.nome, sub: m.dose || "",
                   data: k, hora: h, feito: feitos.has(`${m.id}|${k}|${h}`) });
    }
  }
  return out;
}
export const parseHorarios = t => [...new Set(
  t.split(/[,;\s]+/).filter(x => /^([01]?\d|2[0-3]):[0-5]\d$/.test(x)).map(x => x.padStart(5, "0")))].sort();
