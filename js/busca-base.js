// Busca: normalização (sem acento, sem maiúscula), pontuação, ranking e montagem do índice. Sem DOM nem Firebase.
import { nomeCat, brl } from "./areas/financas/fin-base.js";
import { nivelDe } from "./humor-base.js";

export const normalizar = t => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const dm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`, escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function pontuar(e, termos) {
  const titulo = normalizar(e.titulo), alvo = `${titulo} ${normalizar(e.texto)}`; let s = 0;
  for (const t of termos) {
    if (!alvo.includes(t)) return 0;
    s += titulo.startsWith(t) ? 6 : titulo.split(/\s+/).some(p => p.startsWith(t)) ? 4 : titulo.includes(t) ? 2 : 1;
  }
  return s;
}
const mais = (hoje, n) => { const d = new Date(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1, +hoje.slice(8, 10) + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// Palavras "hoje", "amanhã" e "ontem" filtram por dia; o resto é busca por texto (todas as palavras precisam aparecer)
export function buscar(lista, consulta, hoje, limite = 40) {
  let termos = normalizar(consulta).split(/\s+/).filter(Boolean), dia = null;
  const dias = { hoje: 0, amanha: 1, ontem: -1 }; termos = termos.filter(t => (t in dias ? ((dia = mais(hoje, dias[t])), false) : true));
  if (!termos.length && !dia) return [];
  return lista.filter(e => !dia || e.data === dia).map(e => ({ e, s: termos.length ? pontuar(e, termos) : 1 })).filter(x => x.s > 0)
    .map(x => { let b = 0; if (x.e.data) { const d = Math.abs((new Date(x.e.data) - new Date(hoje)) / 86400000); b = (d <= 7 ? 1.5 : d <= 30 ? .7 : 0) + (x.e.data >= hoje ? .3 : 0); } return { ...x, s: x.s + b }; })
    .sort((a, b) => b.s - a.s || (a.e.data || "").localeCompare(b.e.data || "")).slice(0, limite).map(x => x.e);
}
// Trecho com as palavras achadas em <mark> (esc = função que escapa HTML)
export function destacar(texto, consulta, esc) {
  const norm = normalizar(texto), termos = normalizar(consulta).split(/\s+/).filter(t => t && !["hoje", "amanha", "ontem"].includes(t));
  if (norm.length !== String(texto).length || !termos.length) return esc(texto);
  const faixas = []; for (const t of termos) { let i = norm.indexOf(t); while (i >= 0) { faixas.push([i, i + t.length]); i = norm.indexOf(t, i + t.length); } }
  faixas.sort((a, b) => a[0] - b[0]); const fund = []; for (const f of faixas) { const u = fund[fund.length - 1]; if (u && f[0] <= u[1]) u[1] = Math.max(u[1], f[1]); else fund.push([...f]); }
  let out = "", p = 0; for (const [a, b] of fund) { out += esc(texto.slice(p, a)) + "<mark>" + esc(texto.slice(a, b)) + "</mark>"; p = b; } return out + esc(texto.slice(p));
}
export function montarIndice(d, mods = {}) {
  const L = [], quando = (data, hora) => (data === "0000-00-00" ? "Para depois" : `${dm(data)}${hora ? " · " + hora : ""}`);
  for (const i of [...(d.items || []), ...(d.semData || [])]) {
    if (!["tarefa", "trabalho", "estudo"].includes(i.tipo) || (i.tipo === "estudo" && !mods.estudos) || (i.tipo === "trabalho" && !mods.trabalho)) continue;
    const rot = { tarefa: "Tarefa", trabalho: "Trabalho", estudo: "Foco" }[i.tipo];
    L.push({ grupo: "Tarefas e agenda", tipo: i.tipo, titulo: i.titulo, sub: `${rot} · ${quando(i.data, i.hora)}${i.feito && i.tipo !== "estudo" ? " · feita" : ""}`,
      data: i.data === "0000-00-00" ? null : i.data, texto: `${rot} ${(i.passos || []).map(p => p.t).join(" ")} ${i.nota || ""}`, ref: i });
  }
  if (mods.remedios) for (const m of d.meds || []) L.push({ grupo: "Remédios e cuidados", tipo: "med", titulo: m.nome, sub: `${(m.horarios || []).join(", ")}${m.dose ? " · " + m.dose : ""}${m.ativo === false ? " · pausado" : ""}`, data: null, texto: `remedio medicamento cuidado ${m.dose || ""}`, ref: m });
  if (mods.estudos) {
    for (const p of d.provas || []) L.push({ grupo: "Estudos", tipo: "prova", titulo: p.titulo, sub: `Prova · ${quando(p.data, p.hora)}${p.info ? " · " + p.info : ""}`, data: p.data, texto: `prova ${p.info || ""}`, ref: p });
    for (const k of d.decks || []) L.push({ grupo: "Estudos", tipo: "deck", titulo: k.nome, sub: `Baralho · ${k.total} cartões`, data: null, texto: "baralho cartoes flashcards", ref: k });
  }
  if (mods.financas) {
    for (const r of d.recs || []) L.push({ grupo: "Finanças", tipo: "rec", titulo: r.titulo, sub: `Conta fixa · ${brl(r.valor)}${r.ativo === false ? " · pausada" : ""}`, data: null, texto: "conta fixa recorrente", ref: r });
    for (const c of d.contas || []) L.push({ grupo: "Finanças", tipo: "conta", titulo: c.nome, sub: `Conta · ${brl(c.saldo)}`, data: null, texto: "conta carteira banco saldo", ref: c });
    for (const c of d.cartoes || []) L.push({ grupo: "Finanças", tipo: "cartao", titulo: c.nome, sub: `Cartão de crédito · fecha dia ${c.fechamento}, vence dia ${c.vencimento}`, data: null, texto: "cartao credito fatura", ref: c });
    for (const m of d.metas || []) L.push({ grupo: "Finanças", tipo: "meta", titulo: m.nome, sub: `Guardado · ${brl(m.guardado)}${m.alvo ? " de " + brl(m.alvo) : ""}`, data: null, texto: "guardado meta cofre", ref: m });
    for (const m of d.movs || []) L.push({ grupo: "Lançamentos", tipo: "mov", titulo: m.desc || nomeCat(m.tipo, m.cat), sub: `${dm(m.data)} · ${m.tipo === "entrada" ? "+" : m.tipo === "saida" ? "−" : "↔"} ${brl(m.valor)}`, data: m.data, texto: `lancamento gasto ${nomeCat(m.tipo, m.cat)}`, ref: m });
  }
  for (const m of d.moods || []) { const nota = (m.nota || "").trim(), tags = (m.tags || []).join(", "); if (!nota && !tags) continue;
    L.push({ grupo: "Humor", tipo: "humor", titulo: nota || tags, sub: `${dm(m.data)} · ${nivelDe(m.nivel).r}${nota && tags ? " · " + tags : ""}`, data: m.data, texto: `humor ${tags}`, ref: m }); }
  return L;
}
