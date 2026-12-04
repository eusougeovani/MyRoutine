// Relatório semanal: funções puras (estudos + humor, semana de segunda a domingo)
import { iso, somarDias, inicioSemana } from "../../datas.js";
import { media, nivelDe } from "../../humor-base.js";
import { porMateria } from "../estudos/constancia.js";

const dm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`, DIA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const topTags = hum => { const t = {}; hum.forEach(m => (m.tags || []).forEach(x => (t[x] = (t[x] || 0) + 1))); return Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 4); };

export function dadosSemana(itens, moods, ini, meta = 150) {
  const a0 = iso(ini), a1 = iso(somarDias(ini, 6));
  const est = itens.filter(i => i.tipo === "estudo" && i.data >= a0 && i.data <= a1), hum = moods.filter(m => m.data >= a0 && m.data <= a1);
  const dias = Array.from({ length: 7 }, (_, n) => {
    const d = iso(somarDias(ini, n)), e = est.filter(i => i.data === d), h = hum.filter(m => m.data === d);
    return { data: d, min: e.reduce((s, i) => s + (i.min || 0), 0), humor: media(h), nHumor: h.length };
  });
  const min = dias.reduce((s, d) => s + d.min, 0), melhor = dias.reduce((b, d) => (d.min > (b?.min || 0) ? d : b), null);
  return { ini: a0, fim: a1, dias,
    estudo: { min, ativos: dias.filter(d => d.min > 0).length, meta: meta ? Math.min(100, Math.round(min / meta * 100)) : 0, metaMin: meta,
      melhor: melhor ? { data: melhor.data, min: melhor.min, nome: DIA[new Date(+melhor.data.slice(0, 4), +melhor.data.slice(5, 7) - 1, +melhor.data.slice(8, 10)).getDay()] } : null,
      assuntos: porMateria(est, 3650).filter(m => m.nome !== "Sem assunto") },
    humor: { n: hum.length, media: media(hum), tags: topTags(hum), diasComRegistro: dias.filter(d => d.nHumor).length } };
}
// Últimas n semanas (a atual por último): minutos de foco e humor médio
export function historico(itens, moods, hoje = new Date(), n = 8) {
  const base = inicioSemana(hoje);
  return Array.from({ length: n }, (_, k) => {
    const ini = somarDias(base, -7 * (n - 1 - k)), a0 = iso(ini), a1 = iso(somarDias(ini, 6));
    const est = itens.filter(i => i.tipo === "estudo" && i.data >= a0 && i.data <= a1), hum = moods.filter(m => m.data >= a0 && m.data <= a1);
    return { ini: a0, min: est.reduce((s, i) => s + (i.min || 0), 0), humor: media(hum), n: hum.length };
  });
}
export const fraseSemana = d => (d.estudo.min === 0 && d.humor.n === 0 ? "Semana sem marcações — a próxima é uma nova chance de começar."
  : `Você registrou algo em ${new Set([...d.dias.filter(x => x.min || x.nHumor).map(x => x.data)]).size} de 7 dias.`);
export function textoSemana(d, comEstudo = true) {
  const p = [`Semana de ${dm(d.ini)} a ${dm(d.fim)}:`];
  if (comEstudo) p.push(`${d.estudo.min} min de foco em ${d.estudo.ativos} ${d.estudo.ativos === 1 ? "dia" : "dias"} (${d.estudo.meta}% da meta).`,
    ...(d.estudo.assuntos[0] ? [`Mais estudado: ${d.estudo.assuntos[0].nome} (${d.estudo.assuntos[0].min} min).`] : []));
  p.push(d.humor.n ? `Humor médio: ${nivelDe(d.humor.media).r} (${d.humor.n} ${d.humor.n === 1 ? "registro" : "registros"}).` : "Sem registros de humor.");
  if (d.humor.tags.length) p.push(`Mais marcados: ${d.humor.tags.map(([t, n]) => `${t} (${n})`).join(", ")}.`);
  return p.join(" ");
}
