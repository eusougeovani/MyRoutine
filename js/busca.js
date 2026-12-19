// Busca em todo o app: tarefas, agenda, remédios, provas, contas, lançamentos, baralhos e humor.
// Lê as coleções pequenas inteiras e as grandes numa janela de datas; o índice fica na memória por 5 minutos.
import { lerJanela, lerTodos } from "./dados.js";
import { iso, somarDias } from "./datas.js";
import { prefs } from "./prefs.js";
import { esc } from "./lista.js";
import { abrirMed } from "./meds-ui.js";
import { buscar, montarIndice, destacar } from "./busca-base.js";

const $ = (s, r = document) => r.querySelector(s), K = "mr.buscas";
let indice = null, quando = 0, carregando = null, resultado = [], tempo = 0;
const recentes = () => { try { return JSON.parse(localStorage.getItem(K) || "[]"); } catch { return []; } };
const lembrar = q => { q = q.trim(); if (q.length < 2) return; try { localStorage.setItem(K, JSON.stringify([q, ...recentes().filter(x => x !== q)].slice(0, 6))); } catch {} };
const I = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO = { tarefa: I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>'), med: I('<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)"/><path d="M9.2 14.8l5.6-5.6"/>'),
  prova: I('<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 9h8M8 13h8M8 17h4"/>'), deck: I('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5"/>'),
  fin: I('<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.5h2"/>'), humor: I('<circle cx="12" cy="12" r="9"/><path d="M8.5 14q3.5 3 7 0"/>') };
const icone = t => ICO[{ tarefa: "tarefa", trabalho: "tarefa", estudo: "tarefa", med: "med", prova: "prova", deck: "deck", humor: "humor" }[t] || "fin"];

async function carregar() {
  if (indice && Date.now() - quando < 300000) return indice;
  if (carregando) return carregando;
  const m = prefs().mods, h = new Date(), a = iso(somarDias(h, -90)), b = iso(somarDias(h, 365)), a2 = iso(somarDias(h, -120)), nada = async () => [];
  carregando = Promise.all([lerJanela("items", "data", a, b), lerJanela("items", "data", "0000-00-00", "0000-00-00"), m.remedios ? lerTodos("meds") : nada(),
    m.financas ? lerTodos("frec") : nada(), m.estudos ? lerTodos("provas") : nada(), m.financas ? lerTodos("fcontas") : nada(), m.financas ? lerTodos("fcartoes") : nada(),
    m.financas ? lerTodos("fmetas") : nada(), m.estudos ? lerTodos("decks") : nada(), m.financas ? lerJanela("fmov", "data", a2, b) : nada(), lerJanela("moods", "data", a2, b)])
    .then(([items, semData, meds, recs, provas, contas, cartoes, metas, decks, movs, moods]) => { indice = montarIndice({ items, semData, meds, recs, provas, contas, cartoes, metas, decks, movs, moods }, m); quando = Date.now(); return indice; })
    .finally(() => (carregando = null));
  return carregando;
}
function sugestoes() {
  const m = prefs().mods, rec = recentes(), chips = [["hoje", "Hoje"], ["amanhã", "Amanhã"], ...(m.estudos ? [["prova", "Provas"]] : []), ...(m.remedios ? [["remédio", "Remédios"]] : []), ...(m.financas ? [["conta", "Contas"], ["lançamento", "Gastos"]] : [])];
  $("#busca-st").textContent = ""; $("#busca-res").innerHTML = `${rec.length ? `<p class="menu__rot">Recentes</p><div class="chips chips--quebra">${rec.map(q => `<button class="fch" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>` : ""}
    <p class="menu__rot">Experimente</p><div class="chips chips--quebra">${chips.map(([q, r]) => `<button class="fch" data-q="${esc(q)}">${r}</button>`).join("")}</div>
    <p class="muted busca__dica">Dica: escreva só o começo da palavra, sem se preocupar com acento.</p>`;
}
async function pesquisar() {
  const q = $("#busca-in").value; if (!q.trim()) return sugestoes();
  $("#busca-st").textContent = "Procurando…"; let ind;
  try { ind = await carregar(); } catch { $("#busca-st").textContent = "Não consegui carregar agora. Verifique a internet e tente de novo."; return; }
  if ($("#busca-in").value !== q) return;                       // ela digitou mais enquanto carregava
  resultado = buscar(ind, q, iso(new Date())); const grupos = new Map();
  resultado.forEach((e, i) => { if (!grupos.has(e.grupo)) grupos.set(e.grupo, []); grupos.get(e.grupo).push([e, i]); });
  $("#busca-res").innerHTML = resultado.length ? [...grupos].map(([g, l]) => `<p class="menu__rot">${g}</p><div class="menu">${l.map(([e, i]) => `<button class="menu__i" data-i="${i}">
    <span class="tile">${icone(e.tipo)}</span><span class="menu__t"><span>${destacar(e.titulo, q, esc)}</span><small class="menu__s">${esc(e.sub)}</small></span><span class="menu__chev" aria-hidden="true">›</span></button>`).join("")}</div>`).join("")
    : `<p class="muted busca__dica">Nada encontrado para “${esc(q)}”. Tente só o começo da palavra ou outra palavra.</p>`;
  $("#busca-st").textContent = `${resultado.length} ${resultado.length === 1 ? "resultado" : "resultados"}`;
}
function abrir(e) {
  const r = e.ref, ir = (h, k, v) => { if (k) sessionStorage.setItem(k, v); location.hash = h; };
  if (["tarefa", "trabalho", "estudo"].includes(e.tipo)) import("./agenda.js").then(m => m.abrirItem(r));
  else if (e.tipo === "med") abrirMed(r.id);
  else if (e.tipo === "prova") import("./provas.js").then(m => m.abrirProva(r));
  else if (e.tipo === "rec") import("./areas/financas/fin.js").then(m => m.editarItem({ recId: r.id }));
  else if (e.tipo === "mov") import("./areas/financas/fin.js").then(m => m.abrirLancamento(r));
  else if (e.tipo === "conta") ir("#financas", "mr.faba", "contas");
  else if (e.tipo === "cartao") ir("#financas", "mr.faba", "cartoes");
  else if (e.tipo === "meta") ir("#financas", "mr.faba", "guardados");
  else if (e.tipo === "deck") ir("#estudos", "mr.aba", "cartoes");
  else ir("#humor");
}
export function abrirBusca() { const d = $("#busca-dlg"); if (!d.open) d.showModal(); $("#busca-in").value = ""; sugestoes(); carregar().catch(() => {}); setTimeout(() => $("#busca-in").focus(), 50); }
export function iniciarBusca() {
  $("#btn-busca").addEventListener("click", abrirBusca);
  $("#busca-in").addEventListener("input", () => { clearTimeout(tempo); tempo = setTimeout(pesquisar, 120); });
  $("#busca-form").addEventListener("submit", e => { e.preventDefault(); const p = $("#busca-res .menu__i"); if (p) p.click(); });
  $("#busca-res").addEventListener("click", e => {
    const c = e.target.closest("[data-q]"); if (c) { $("#busca-in").value = c.dataset.q; $("#busca-in").focus(); pesquisar(); return; }
    const b = e.target.closest("[data-i]"); if (!b) return; lembrar($("#busca-in").value); $("#busca-dlg").close(); abrir(resultado[+b.dataset.i]);
  });
  document.addEventListener("keydown", e => {
    const digitando = e.target.closest?.("input, textarea, select, [contenteditable]");
    if ((e.key === "/" && !digitando && !e.ctrlKey && !e.metaKey) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey))) { if (!$("#tela-app").hidden) { e.preventDefault(); abrirBusca(); } }
  });
}
