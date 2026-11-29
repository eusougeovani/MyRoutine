import { iso, deIso, somarDias, inicioSemana } from "../../datas.js";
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

// Por assunto, nos últimos N dias (sem assunto = "Sem assunto")
export function porMateria(itens, dias = 30, agora = new Date()) {
  const desde = iso(somarDias(agora, -(dias - 1))), g = {};
  itens.filter(i => i.data >= desde).forEach(i => {
    const nome = !i.titulo || i.titulo === "Estudo" ? "Sem assunto" : i.titulo, m = (g[nome] ||= { nome, min: 0, n: 0, hs: [] });
    m.min += i.min || 0; m.n++; if (i.humor) m.hs.push(i.humor);
  });
  return Object.values(g).map(m => ({ nome: m.nome, min: m.min, n: m.n, humor: m.hs.length ? m.hs.reduce((a, b) => a + b, 0) / m.hs.length : null }))
    .sort((a, b) => b.min - a.min).slice(0, 6);
}

// Resumo da semana (segunda a domingo) comparado à anterior, sem julgamento
const dm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const DIA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export function resumoSemana(itens, agora = new Date()) {
  const i0 = inicioSemana(agora), a0 = iso(i0), a1 = iso(somarDias(i0, 6)), p0 = iso(somarDias(i0, -7)), p1 = iso(somarDias(i0, -1));
  const sem = itens.filter(i => i.data >= a0 && i.data <= a1), soma = l => l.reduce((t, i) => t + (i.min || 0), 0);
  const anterior = soma(itens.filter(i => i.data >= p0 && i.data <= p1)), min = soma(sem), por = {};
  sem.forEach(i => (por[i.data] = (por[i.data] || 0) + (i.min || 0)));
  const dias = Object.keys(por).length, top = Object.entries(por).sort((a, b) => b[1] - a[1])[0];
  const melhor = top ? { data: top[0], nome: DIA[deIso(top[0]).getDay()], min: top[1] } : null;
  const materia = porMateria(sem, 7, agora).filter(m => m.nome !== "Sem assunto")[0] || null;
  const texto = `Semana de ${dm(a0)} a ${dm(a1)}: ${min} min de foco em ${dias} ${dias === 1 ? "dia" : "dias"}.`
    + (materia ? ` Mais estudado: ${materia.nome} (${materia.min} min).` : "") + (melhor ? ` Melhor dia: ${melhor.nome} (${melhor.min} min).` : "")
    + ` Semana passada: ${anterior} min.`;
  return { min, dias, anterior, melhor, materia, texto };
}
