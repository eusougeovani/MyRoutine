import { observar, criar, criarRapido, atualizar, remover, deleteField, observarMeds, observarLogs, marcarTomado, observarMoods, observarRec, observarMov, observarCartoesFin, observarFaturas, contarCartoes, observarProvas } from "./dados.js";
import { humorPorDia } from "./humor-base.js";
import { ocorrencias } from "./meds.js";
import { setMeds, abrirMed } from "./meds-ui.js";
import { ocorrenciasRec, ocorrenciasFaturas, somarMes } from "./areas/financas/fin-base.js";
import { renderPainel } from "./dashboard.js";
import { prefs } from "./prefs.js";
import { iso, deIso, somarDias, inicioSemana, fmt, diasAte } from "./datas.js";
import { listaHTML, ordenar, itemHTML, esc } from "./lista.js";
import { aviso } from "./avisos.js";

const $ = (s, r = document) => r.querySelector(s);
const cache = new Map();                       // id -> item (para editar)
let estado = { modo: "dia", ref: new Date() };
let offHoje, offCal, offMeds, offLH, offLC, offMC, offCT, offFH, offFC, offMH, moodsHoje = [], moodsCal = [], relogio, itensHoje = [], itensCal = [];
let meds = [], logsHoje = [], logsCal = [], gancho = () => {}, opcoes = { meds: true, humor: true, fin: false }, recs = [], cartoesFin = [], fatHoje = [], fatCal = [], finHoje = [], finCal = [];
export const aoMudarMeds = f => (gancho = f);
const compH = () => { const h = iso(new Date()); return [...itensHoje, ...ocorrencias(meds, h, h, logsHoje), ...ocorrenciasRec(recs, h, h, finHoje), ...ocorrenciasFaturas(cartoesFin, fatHoje, h, h), ...provaItems(h, h)]; };
const compC = () => { const [a, b] = faixa(); return [...itensCal, ...ocorrencias(meds, a, b, logsCal), ...ocorrenciasRec(recs, a, b, finCal), ...ocorrenciasFaturas(cartoesFin, fatCal, a, b), ...provaItems(a, b)]; };
// contas a vencer nos próximos 7 dias viram avisos às 9h (mesmo mecanismo dos remédios)
const extrasContas = () => {
  if (!opcoes.fin) return []; const h = iso(new Date());
  const h7 = iso(somarDias(new Date(), 7));
  return [...ocorrenciasRec(recs, h, h7, finHoje), ...ocorrenciasFaturas(cartoesFin, fatHoje, h, h7)].map(o => ({ titulo: `Vence: ${o.titulo}`, data: o.data, hora: "09:00", feito: o.feito, cat: "conta" }));
};

const guardar = a => a.forEach(i => cache.set(i.id, i));
let cartoesN = 0, offsFin = [], offsFinCal = [], offProv = null, provas = [], primeiraLeitura = false;   // só mostra o Hoje depois da 1ª leitura (evita piscar "dia livre")
function atualizarCartoes() { contarCartoes(iso(new Date()), prefs().novosPorDia).then(n => { cartoesN = n; renderHoje(); }).catch(() => {}); }
document.addEventListener("cartoes-mudou", () => { if (prefs().mods.estudos) atualizarCartoes(); });
let filtro = "tudo"; const filtroOk = i => filtro === "tudo" || i.tipo === filtro;
const provaItems = (a, b) => provas.filter(p => p.data >= a && p.data <= b).map(p => ({ id: `p:${p.id}`, tipo: "prova", provaId: p.id, titulo: p.titulo, sub: p.info || "", data: p.data, hora: p.hora || null, feito: false }));
const abrirProvaLazy = (p, data) => import("./provas.js").then(m => m.abrirProva(p, data));
const emDias = n => (n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`);
const proximaProva = () => { const h = iso(new Date()); return provas.filter(p => p.data >= h && diasAte(h, p.data) <= 90).sort((x, y) => (x.data + (x.hora || "")).localeCompare(y.data + (y.hora || "")))[0]; };

// Resumo do dia para o painel do Hoje (tudo vem do que o calendário já carregou)
function resumo() {
  const todos = compH(), a = new Date(), h = iso(a), p = n => String(n).padStart(2, "0"), hm = `${p(a.getHours())}:${p(a.getMinutes())}`;
  const por = t => todos.filter(i => i.tipo === t);
  const tar = por("tarefa"), rem = por("remedio").filter(i => i.cat === "remedio"), trab = por("trabalho").filter(i => i.cat !== "pausa");
  const proxRem = rem.filter(i => !i.feito && i.hora > hm).sort((x, y) => x.hora.localeCompare(y.hora))[0];
  const proxTrab = trab.filter(i => !i.feito).sort((x, y) => (x.hora || "99").localeCompare(y.hora || "99"))[0];
  const h7 = iso(somarDias(a, 7)), venc = [...ocorrenciasRec(recs, h, h7, finHoje), ...ocorrenciasFaturas(cartoesFin, fatHoje, h, h7)].filter(o => !o.feito).sort((x, y) => x.data.localeCompare(y.data));
  const hs = [...moodsHoje].sort((x, y) => x.hora.localeCompare(y.hora));
  return { tarefas: { feitas: tar.filter(i => i.feito).length, total: tar.length },
    remedios: { pend: rem.filter(i => !i.feito && i.hora <= hm).length, prox: proxRem?.hora || null, total: rem.length },
    humor: { n: hs.length, ultimo: hs.length ? hs[hs.length - 1].nivel : null },
    estudo: { min: todos.filter(i => i.tipo === "estudo").reduce((s, i) => s + (i.min || 0), 0) },
    cartoes: cartoesN,
    trabalho: { prox: proxTrab ? { hora: proxTrab.hora, titulo: proxTrab.titulo } : null },
    fin: { n: venc.length, prox: venc[0] ? { data: venc[0].data, titulo: venc[0].titulo } : null } };
}

/* ---------- Hoje ---------- */
function renderHoje() {
  if (!primeiraLeitura) return;
  const todos = compH(); guardar(todos);
  const oAll = ordenar(todos), o = oAll.filter(i => i.tipo !== "estudo"), pend = o.filter(i => !i.feito);
  const ag = new Date(), hm = `${String(ag.getHours()).padStart(2, "0")}:${String(ag.getMinutes()).padStart(2, "0")}`;
  const atras = o.filter(i => i.tipo === "remedio" && !i.feito && i.hora <= hm);
  $("#pendentes").innerHTML = atras.length
    ? `<p class="pend__t">Para fazer agora</p><ul class="itens">${atras.map(itemHTML).join("")}</ul>` : "";
  const prox = pend[0];
  const pr = proximaProva();
  $("#agora").innerHTML = pr ? `Próxima prova: <strong>${esc(pr.titulo)}</strong> · ${emDias(diasAte(iso(new Date()), pr.data))}` : !o.length ? "Dia livre por aqui" : prox ? `Próximo: <strong>${prox.hora ? prox.hora + " · " : ""}${esc(prox.titulo)}</strong>` : "Tudo certo por hoje";
  const linha = oAll.filter(i => !atras.includes(i));
  $("#lista-hoje").innerHTML = linha.length ? `<ul class="itens tempo">${linha.map(i => itemHTML(i).replace("<li ", `<li data-h="${i.hora || "livre"}" `)).join("")}</ul>` : "";
  $("#vazio-hoje").hidden = o.length > 0;
  renderPainel(resumo(), prefs().mods);
}

/* ---------- Calendário ---------- */
function faixa() {
  const r = estado.ref;
  if (estado.modo === "dia") return [iso(r), iso(r)];
  if (estado.modo === "semana") { const i = inicioSemana(r); return [iso(i), iso(somarDias(i, 6))]; }
  return [iso(new Date(r.getFullYear(), r.getMonth(), 1)), iso(new Date(r.getFullYear(), r.getMonth() + 1, 0))];
}
function assinarCal() {
  offCal?.(); const [a, b] = faixa();
  offCal = observar(a, b, x => { itensCal = x; guardar(x); renderCal(); });
  offLC?.(); offLC = !opcoes.meds ? null : observarLogs(a, b, l => { logsCal = l; renderCal(); });
  offMC?.(); offMC = !opcoes.humor ? null : observarMoods(a, b, l => { moodsCal = l; renderCal(); });
  offsFinCal.forEach(f => f());
  offsFinCal = !opcoes.fin ? [] : [observarMov(a, b, l => { finCal = l; renderCal(); }), observarFaturas(somarMes(a.slice(0, 7), -1), b.slice(0, 7), l => { fatCal = l; renderCal(); })];
  renderCal();
}
function rotuloCal() {
  const r = estado.ref;
  if (estado.modo === "dia") return fmt(r, { weekday: "long", day: "numeric", month: "long" });
  if (estado.modo === "mes") return fmt(r, { month: "long", year: "numeric" });
  const i = inicioSemana(r); return `${fmt(i, { day: "numeric", month: "short" })} a ${fmt(somarDias(i, 6), { day: "numeric", month: "short" })}`;
}
function renderCal() {
  $("#cal-rotulo").textContent = rotuloCal(); renderProvas();
  document.querySelectorAll("[data-f]").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === filtro));
  document.querySelectorAll("[data-modo]").forEach(b => b.setAttribute("aria-pressed", b.dataset.modo === estado.modo));
  const alvo = $("#cal-corpo"), por = {}, todosC = compC(); guardar(todosC);
  todosC.filter(filtroOk).forEach(i => (por[i.data] ||= []).push(i));
  const hum = humorPorDia(moodsCal);

  const bloco = x => itemHTML(x).replace("<li ", `<li data-t="${x.tipo || "tarefa"}" `);
  const lista = l => `<ul class="itens">${ordenar(l).map(bloco).join("")}</ul>`;
  const hoje = iso(new Date());
  if (estado.modo === "dia") {
    const l = por[iso(estado.ref)] || [], h = x => +x.hora.slice(0, 2);
    const com = l.filter(x => x.hora), sem = l.filter(x => !x.hora);
    const ini = Math.min(7, ...com.map(h)), fim = Math.max(22, ...com.map(h));
    alvo.innerHTML = (hum[iso(estado.ref)] ? `<p class="muted">Humor do dia: ${hum[iso(estado.ref)]}</p>` : "")
      + `<div class="grade"><div class="hora"><span>Dia todo</span><div>${sem.length ? lista(sem) : ""}</div></div>`
      + Array.from({ length: fim - ini + 1 }, (_, n) => {
        const hr = ini + n, t = String(hr).padStart(2, "0") + ":00", deste = com.filter(x => h(x) === hr);
        return `<div class="hora"><span>${t}</span><div>${deste.length ? lista(deste) : `<button class="vaga" data-hora="${t}" aria-label="Adicionar às ${t}"></button>`}</div></div>`;
      }).join("") + "</div>";
  } else if (estado.modo === "semana") {
    const i0 = inicioSemana(estado.ref);
    alvo.innerHTML = Array.from({ length: 7 }, (_, n) => {
      const d = somarDias(i0, n), k = iso(d), l = por[k] || [];
      return `<section class="agd ${k === hoje ? "agd--hoje" : ""}"><button class="agd__d" data-dia="${k}"><small>${fmt(d, { weekday: "short" }).replace(".", "")}</small><b>${d.getDate()}</b></button><div>${l.length ? lista(l) : `<p class="muted">Livre</p>`}</div></section>`;
    }).join("");
  } else {
    const r = estado.ref, prim = new Date(r.getFullYear(), r.getMonth(), 1), tot = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
    let h = `<div class="mes gmes">${["S", "T", "Q", "Q", "S", "S", "D"].map(x => `<span class="mes__cab" aria-hidden="true">${x}</span>`).join("")}`;
    h += "<span></span>".repeat((prim.getDay() + 6) % 7);
    for (let d = 1; d <= tot; d++) {
      const k = iso(new Date(r.getFullYear(), r.getMonth(), d)), l = ordenar(por[k] || []);
      h += `<button class="mes__dia ${k === hoje ? "mes__dia--hoje" : ""}" data-dia="${k}" aria-label="${d}, ${l.length ? l.length + " itens" : "livre"}"><b>${d}</b>${l.slice(0, 2).map(x => `<span class="ev" data-t="${x.tipo || "tarefa"}">${esc(x.titulo)}</span>`).join("")}${l.length > 2 ? `<small>+${l.length - 2}</small>` : ""}</button>`;
    }
    alvo.innerHTML = h + "</div>";
  }
}
const passo = n => { const r = estado.ref;
  estado.ref = estado.modo === "dia" ? somarDias(r, n) : estado.modo === "semana" ? somarDias(r, 7 * n) : new Date(r.getFullYear(), r.getMonth() + n, 1);
  assinarCal(); };

/* ---------- Formulário ---------- */
const form = $("#form-item"), dlg = $("#form-wrap");
let editando = null;
export function novaTarefa(data = iso(new Date()), cat = "tarefa") { abrir(null, data, cat); }
function abrir(item, data, cat = "tarefa") {
  editando = item; form.reset();
  $("#f-titulo-h").textContent = item ? "Editar item" : "Novo item";
  form.titulo.value = item?.titulo || "";
  form.data.value = item?.data || data;
  form.hora.value = item?.hora || ""; form.horaFim.value = item?.horaFim || "";
  form.cat.value = item ? (item.tipo === "trabalho" ? (item.cat || "bloco") : "tarefa") : cat;
  form.passos.value = (item?.passos || []).map(p => p.t).join("\n");
  form.repete.value = item?.repete || "";
  $("#f-excluir").hidden = !item;
  dlg.showModal(); form.titulo.focus();
}
form.addEventListener("submit", e => {
  e.preventDefault();
  const titulo = form.titulo.value.trim(); if (!titulo) { form.titulo.focus(); return; }
  const antigos = editando?.passos || [];
  const passos = form.passos.value.split("\n").map(t => t.trim()).filter(Boolean)
    .map(t => ({ t, f: antigos.find(p => p.t === t)?.f || false }));
  const c = form.cat.value, trab = c !== "tarefa";
  const dados = { tipo: trab ? "trabalho" : "tarefa", titulo, data: form.data.value, hora: form.hora.value || null,
    horaFim: form.horaFim.value || null, passos };
  if (editando) atualizar(editando.id, { ...dados, cat: trab ? c : deleteField(), repete: form.repete.value || deleteField() });
  else criar({ ...dados, ...(trab ? { cat: c } : {}), ...(form.repete.value ? { repete: form.repete.value } : {}), feito: false });
  dlg.close(); aviso(editando ? "Tarefa atualizada ✓" : "Tarefa criada ✓");
});
$("#f-cancelar").addEventListener("click", () => dlg.close());
$("#f-excluir").addEventListener("click", () => {
  if (editando && confirm("Excluir esta tarefa?")) { remover(editando.id); dlg.close(); }
});

/* ---------- Cliques nas listas (Hoje e Calendário) ---------- */
function cliqueLista(e) {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const item = cache.get(b.closest(".item")?.dataset.id); if (!item) return;
  acaoItem(item, b.dataset.act, b.dataset.i);
}
// Toque num item (também usado pela busca): concluir, editar ou marcar passo. Quem conclui recebe aviso com "Desfazer".
function proximaData(item) {
  const hoje = iso(new Date()), sem = item.repete === "semana";
  let d = deIso(!sem && item.data < hoje ? hoje : item.data);
  do d = somarDias(d, sem ? 7 : 1); while (iso(d) <= hoje || (item.repete === "util" && d.getDay() % 6 === 0));
  return iso(d);
}
// Conclui e, se repetir, cria a próxima vez. Devolve a função de desfazer.
function concluir(item, passos) {
  const antes = { feito: false, passos: item.passos || [] };
  if (!item.repete || item.data === "0000-00-00") { atualizar(item.id, { feito: true, passos }); return () => atualizar(item.id, antes); }
  const { tipo, titulo, hora = null, horaFim = null, cat, repete } = item;
  const id = criarRapido({ tipo, titulo, hora, horaFim, ...(cat ? { cat } : {}), repete, data: proximaData(item), feito: false, passos: passos.map(p => ({ ...p, f: false })) });
  atualizar(item.id, { feito: true, passos, repete: deleteField() });
  return () => { remover(id); atualizar(item.id, { ...antes, repete }); };
}
function marcarPassos(item, passos) {
  if (!item.feito && passos.length && passos.every(p => p.f)) aviso("Rotina concluída ✓", concluir(item, passos));
  else atualizar(item.id, { passos });
}
export function acaoItem(item, act, passo) {
  if (item.tipo === "conta") { import("./areas/financas/fin.js").then(m => (act === "toggle" ? m.baixarItem(item) : m.editarItem(item))); return; }
  if (item.tipo === "prova") { if (act === "editar") abrirProvaLazy(provas.find(p => p.id === item.provaId)); return; }
  if (item.tipo === "estudo") { if (act === "editar") import("./areas/estudos/foco.js").then(m => m.abrirSessao(item)); return; }
  if (item.tipo === "remedio") {
    if (act === "toggle") {
      marcarTomado(item.medId, item.data, item.hora, !item.feito);
      aviso(item.feito ? "Desmarcado" : `${item.titulo}: ${item.cat && item.cat !== "remedio" ? "feito" : "tomado"} ✓`, () => marcarTomado(item.medId, item.data, item.hora, item.feito));
    } else if (act === "editar") abrirMed(item.medId);
    return;
  }
  if (act === "guiar") { import("./passo-a-passo.js").then(m => m.guiar(item, passos => marcarPassos(item, passos))); return; }
  if (act === "toggle") {
    if (!item.feito) aviso("Tarefa concluída ✓", concluir(item, item.passos || []));
    else { atualizar(item.id, { feito: false }); aviso("Tarefa reaberta", () => atualizar(item.id, { feito: true })); }
  }
  else if (act === "editar") abrir(item);
  else if (act === "passo") marcarPassos(item, item.passos.map((p, n) => (n === +passo ? { ...p, f: !p.f } : p)));
}
export function abrirItem(item) { guardar([item]); acaoItem(item, "editar"); }

export function iniciarAgenda(o = {}) {
  opcoes = { meds: o.meds ?? true, humor: o.humor ?? true, fin: o.fin ?? false };
  document.querySelectorAll("[data-modf]").forEach(el => (el.hidden = !prefs().mods[el.dataset.modf]));
  if (prefs().mods.estudos) atualizarCartoes();
  const h = iso(new Date());
  offHoje = observar(h, h, x => { itensHoje = x; guardar(x); primeiraLeitura = true; renderHoje(); });
  offMeds = !opcoes.meds ? null : observarMeds(m => { meds = m; setMeds(m); renderHoje(); renderCal(); gancho(meds, logsHoje, extrasContas()); });
  offLH = !opcoes.meds ? null : observarLogs(h, h, l => { logsHoje = l; renderHoje(); gancho(meds, logsHoje, extrasContas()); });
  relogio = setInterval(renderHoje, 60000);
  offMH = !opcoes.humor ? null : observarMoods(h, h, l => { moodsHoje = l; renderHoje(); });
  offProv = !prefs().mods.estudos ? null : observarProvas(iso(somarDias(new Date(), -30)), l => { provas = l; renderHoje(); renderCal(); });
  const m0 = h.slice(0, 7), notif = () => { renderHoje(); renderCal(); gancho(meds, logsHoje, extrasContas()); };
  offsFin = !opcoes.fin ? [] : [observarRec(c => { recs = c; notif(); }), observarCartoesFin(c => { cartoesFin = c; notif(); }),
    observarFaturas(somarMes(m0, -1), somarMes(m0, 1), l => { fatHoje = l; notif(); })];
  if (opcoes.fin) offsFin.push(observarMov(h, iso(somarDias(new Date(), 7)), l => { finHoje = l; notif(); }));
  estado = { modo: "dia", ref: new Date() }; assinarCal();
}
export function pararAgenda() {
  [offHoje, offCal, offMeds, offLH, offLC, offMC, offCT, offFH, offFC, offMH].forEach(f => f?.()); clearInterval(relogio); offProv?.(); offProv = null; offsFin.forEach(f => f()); offsFinCal.forEach(f => f()); offsFin = []; offsFinCal = [];
  cache.clear(); itensHoje = itensCal = []; meds = logsHoje = logsCal = recs = cartoesFin = fatHoje = fatCal = finHoje = finCal = moodsHoje = provas = []; primeiraLeitura = false;
}

$("#lista-hoje").addEventListener("click", cliqueLista);
$("#pendentes").addEventListener("click", cliqueLista);
$("#cal-corpo").addEventListener("click", e => {
  if (e.target.closest("#cal-add")) { novaTarefa(iso(estado.ref)); return; }
  if (e.target.closest("#cal-add-prova")) { abrirProvaLazy(null, iso(estado.ref)); return; }
  const v = e.target.closest("[data-hora]");
  if (v) { novaTarefa(iso(estado.ref)); form.hora.value = v.dataset.hora; return; }
  const d = e.target.closest("[data-dia]");
  if (d) { estado = { modo: "dia", ref: deIso(d.dataset.dia) }; assinarCal(); return; }
  cliqueLista(e);
});
document.querySelectorAll("[data-modo]").forEach(b => b.addEventListener("click", () => { estado.modo = b.dataset.modo; assinarCal(); }));
$("#cal-ant").addEventListener("click", () => passo(-1));
$("#cal-prox").addEventListener("click", () => passo(1));
$("#cal-hoje").addEventListener("click", () => { estado.ref = new Date(); assinarCal(); });

export const registrar = guardar;
export const cliqueItem = cliqueLista;

document.querySelectorAll("[data-f]").forEach(b => b.addEventListener("click", () => { filtro = b.dataset.f; renderCal(); }));

/* ---------- Provas no Calendário: contagem regressiva das próximas ---------- */
function renderProvas() {
  const card = $("#provas-card"); if (!prefs().mods.estudos) { card.hidden = true; return; }
  const h = iso(new Date()), prox = provas.filter(p => p.data >= h).sort((a, b) => (a.data + (a.hora || "")).localeCompare(b.data + (b.hora || ""))).slice(0, 3);
  card.hidden = false;
  $("#provas-lista").innerHTML = prox.length ? prox.map((p, i) => { const n = diasAte(h, p.data);
    return `<button class="prova ${i === 0 ? "prova--prox" : ""}" data-prova="${p.id}"><span class="prova__d">${n === 0 ? "<b>Hoje</b>" : `<b>${n}</b><small>${n === 1 ? "DIA" : "DIAS"}</small>`}</span>
      <span class="prova__t"><strong>${esc(p.titulo)}${i === 0 ? " <em>próxima</em>" : ""}</strong><small>${esc(p.info || "")}${p.info ? " · " : ""}${p.data.slice(8, 10)}/${p.data.slice(5, 7)}${p.hora ? " · " + p.hora : ""}</small></span></button>`; }).join("")
    : `<p class="muted">Nenhuma prova cadastrada.</p>`;
}
$("#provas-lista").addEventListener("click", e => { const b = e.target.closest("[data-prova]"); if (b) abrirProvaLazy(provas.find(p => p.id === b.dataset.prova)); });
$("#prova-nova").addEventListener("click", () => abrirProvaLazy(null, iso(estado.ref)));

document.addEventListener("prefs-mudou", () => renderHoje());
