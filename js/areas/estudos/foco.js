// Foco (Lumina enxuto): cronômetro + diário de sessão + constância. Sessões são itens tipo "estudo" (aparecem no calendário).
import { observar, criar, atualizar, remover, deleteField, salvarMood } from "../../dados.js";
import { iso, somarDias } from "../../datas.js";
import { NIVEIS, emojiDe } from "../../humor-base.js";
import { prefs } from "../../prefs.js";
import { listaHTML, esc } from "../../lista.js";
import { aviso } from "../../avisos.js";
import { calcular, porMateria, resumoSemana } from "./constancia.js";
import { musica } from "./musica.js";

const $ = (s, r = document) => r.querySelector(s);
const p2 = n => String(n).padStart(2, "0"), K = "mr.foco", C = 2 * Math.PI * 88;
let cfg = { foco: 25, pausa: 5 }, fase = "foco", total = 25 * 60000, resta = total, fimEm = 0, rodando = false;
let tick = 0, wl = null, ctx = null, fimAcoes = [], itens = [], off;

/* ---------- Cronômetro (baseado em horário final: não "atrasa" se o navegador segurar o timer) ---------- */
const fmtT = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${p2(Math.floor(s / 60))}:${p2(s % 60)}`; };
const salvarEstado = () => { try { localStorage.setItem(K, JSON.stringify({ cfg, fase, total, resta, fimEm, rodando })); } catch {} };
function pintar() {
  const r = rodando ? Math.max(0, fimEm - Date.now()) : resta;
  $("#foco-tempo").textContent = fmtT(r);
  $("#foco-modo").textContent = fase === "foco" ? "Foco" : "Pausa";
  $("#foco-anel").style.strokeDasharray = C; $("#foco-anel").style.strokeDashoffset = C * (1 - r / total);
  $("#foco-iniciar").textContent = rodando ? "Pausar" : (resta < total && resta > 0 ? "Continuar" : "Iniciar");
  document.querySelectorAll("[data-preset]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.preset === cfg.foco));
  $("#foco-min").value = cfg.foco; $("#foco-min-p").value = cfg.pausa;
}
function trocarFase(f) { fase = f; total = (f === "foco" ? cfg.foco : cfg.pausa) * 60000; resta = total; salvarEstado(); }
async function pedirTela() { if (!prefs().tela || !("wakeLock" in navigator)) return; try { wl = await navigator.wakeLock.request("screen"); } catch {} }
function soltarTela() { wl?.release?.().catch(() => {}); wl = null; }
function iniciar() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.();   // precisa nascer de um toque
  $("#foco-aviso").hidden = true; rodando = true; fimEm = Date.now() + resta;
  clearInterval(tick); tick = setInterval(passo, 250); pedirTela(); salvarEstado(); pintar();
  if (musica.auto()) fase === "foco" ? musica.tocar() : musica.pausar();   // música só durante o foco
}
function pausar() {
  if (!rodando) return;
  resta = Math.max(0, fimEm - Date.now()); rodando = false; clearInterval(tick); soltarTela(); salvarEstado(); pintar();
  if (musica.auto()) musica.pausar();
}
const zerar = () => { pausar(); resta = total; salvarEstado(); pintar(); };
function passo() { fimEm - Date.now() <= 0 ? terminar() : pintar(); }
function terminar() { if (musica.auto()) musica.pausar(); rodando = false; clearInterval(tick); soltarTela(); resta = 0; salvarEstado(); pintar(); avisar(); mostrarFim(); }

function avisar() {
  try {
    const t = ctx.currentTime;
    [0, .35].forEach(d => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.35, t + d + .03); g.gain.exponentialRampToValueAtTime(.0001, t + d + .3);
      o.start(t + d); o.stop(t + d + .32);
    });
  } catch {}
  if (prefs().vibrar) navigator.vibrate?.([300, 150, 300]);
}
const fimDlg = $("#foco-fim");
function mostrarFim() {
  const f = fase === "foco";
  $("#foco-fim-t").textContent = f ? "Foco concluído" : "A pausa terminou";
  $("#foco-fim-p").textContent = f ? `${cfg.foco} minutos. Quer registrar como foi?` : "Volte quando estiver pronta.";
  const irPausa = () => { trocarFase("pausa"); iniciar(); };
  fimAcoes = f
    ? [["Registrar e ir para a pausa", "primario", () => abrirSessao(null, { min: cfg.foco, depois: irPausa })], ["Só começar a pausa", "", irPausa], ["Agora não", "fantasma", () => {}]]
    : [["Voltar ao foco", "primario", () => { trocarFase("foco"); iniciar(); }], ["Parar por agora", "fantasma", () => {}]];
  $("#foco-fim-acoes").innerHTML = fimAcoes.map(([t, c], i) => `<button class="btn ${c ? "btn--" + c : ""}" data-i="${i}">${t}</button>`).join("");
  fimDlg.showModal();
}
$("#foco-fim-acoes").addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) { fimDlg.close(); fimAcoes[+b.dataset.i][2](); } });
fimDlg.addEventListener("close", () => { if (!rodando && resta === 0) { trocarFase("foco"); pintar(); } });

$("#foco-iniciar").addEventListener("click", () => (rodando ? pausar() : iniciar()));
$("#foco-zerar").addEventListener("click", zerar);
document.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => {
  if (rodando) return; const m = { 25: 5, 50: 10, 90: 20 }[b.dataset.preset];
  cfg = { foco: +b.dataset.preset, pausa: m }; trocarFase("foco"); pintar();
}));
const custom = () => { if (rodando) return; cfg = { foco: Math.min(180, Math.max(1, +$("#foco-min").value || 25)), pausa: Math.min(60, Math.max(1, +$("#foco-min-p").value || 5)) }; trocarFase("foco"); pintar(); };
$("#foco-min").addEventListener("change", custom); $("#foco-min-p").addEventListener("change", custom);
// Guarda Foco: o tempo não corre escondido
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (rodando && prefs().guarda) { pausar(); $("#foco-aviso").hidden = false; } }
  else if (rodando) pedirTela();
});
try {                      // retoma se a página recarregou com o cronômetro rodando
  const s = JSON.parse(localStorage.getItem(K) || "null");
  if (s) { ({ cfg, fase, total, resta, fimEm } = { ...{ cfg, fase, total, resta, fimEm }, ...s });
    if (s.rodando && fimEm > Date.now()) { rodando = true; tick = setInterval(passo, 250); } else if (s.rodando) resta = total; }
} catch {}
pintar();

/* ---------- Diário da sessão ---------- */
const dlg = $("#sessao-dlg"), form = $("#sessao-form");
let editando = null, depois = null;
$("#sessao-niveis").innerHTML = NIVEIS.map(n => `<label class="nivel"><input type="radio" name="humor" value="${n.n}">
  <span><b aria-hidden="true">${n.e}</b><small>${n.r}</small></span></label>`).join("");
const materias = () => [...new Set(itens.filter(i => i.titulo !== "Estudo").map(i => i.titulo))];

export function abrirSessao(item, opc = {}) {
  editando = item?.id ? item : null; depois = opc.depois || null; form.reset();
  const min = item?.min ?? opc.min ?? 25, ini = new Date(Date.now() - min * 60000);
  form.min.value = min; form.materia.value = item && item.titulo !== "Estudo" ? item.titulo : "";
  form.data.value = item?.data || iso(ini); form.hora.value = item?.hora || `${p2(ini.getHours())}:${p2(ini.getMinutes())}`;
  form.nota.value = item?.nota || ""; if (item?.humor) form.humor.value = item.humor;
  $("#materias").innerHTML = materias().map(m => `<option value="${esc(m)}">`).join("");
  $("#sessao-h").textContent = editando ? "Editar sessão" : "Como foi?"; $("#sessao-excluir").hidden = !editando;
  dlg.showModal(); form.min.focus();
}
form.addEventListener("submit", e => {
  e.preventDefault();
  const h = form.humor.value, nota = form.nota.value.trim();
  const d = { tipo: "estudo", titulo: form.materia.value.trim() || "Estudo", data: form.data.value, hora: form.hora.value || null,
    min: Math.min(1440, Math.max(1, Math.round(+form.min.value || 1))), feito: true };
  if (editando) atualizar(editando.id, { ...d, humor: h ? +h : deleteField(), nota: nota || deleteField() });
  else {
    criar({ ...d, ...(h ? { humor: +h } : {}), ...(nota ? { nota } : {}) });
    if (h) salvarMood({ data: d.data, hora: d.hora || "00:00", nivel: +h, tags: ["Estudo"], nota: "" });   // alimenta o Humor
  }
  dlg.close(); aviso(editando ? "Sessão atualizada ✓" : "Sessão registrada ✓"); depois?.();
});
$("#sessao-cancelar").addEventListener("click", () => { dlg.close(); });
$("#sessao-excluir").addEventListener("click", () => { if (editando && confirm("Excluir esta sessão?")) { remover(editando.id); dlg.close(); } });
$("#foco-manual").addEventListener("click", () => abrirSessao(null, { min: 25 }));

/* ---------- Constância ---------- */
function render() {
  const c = calcular(itens), meta = prefs().metaSemana || 150, pct = Math.min(100, Math.round(c.semana / meta * 100));
  const max = Math.max(30, ...c.ultimos.map(u => u.min)), L = ["D", "S", "T", "Q", "Q", "S", "S"];
  $("#foco-const").innerHTML = `
    <div class="kpis"><div class="kpi"><strong>${c.minHoje}</strong><span>min hoje</span></div>
      <div class="kpi"><strong>${c.seq >= 59 ? "60+" : c.seq}</strong><span>${c.seq === 1 ? "dia seguido" : "dias seguidos"}</span></div>
      <div class="kpi"><strong>${pct}%</strong><span>da meta da semana</span></div></div>
    <div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Meta da semana"><i style="width:${pct}%"></i></div>
    <p class="muted">${c.semana} de ${meta} min nesta semana${c.seq === 0 ? ". Comece quando quiser." : "."}</p>
    <div class="barras barras--sm">${c.ultimos.map(u => `<div class="col" role="img" aria-label="${u.min} minutos"><span class="col__e">${u.min || ""}</span>
      <div class="col__b ${u.min ? "" : "col__b--vazio"}" style="height:${u.min ? Math.max(8, Math.round(u.min / max * 80)) : 6}px"></div><span class="muted">${L[u.d.getDay()]}</span></div>`).join("")}</div>`;
  renderExtras();
  $("#foco-lista").innerHTML = listaHTML(itens.filter(i => i.data === iso(new Date()))) || `<p class="muted">Nenhuma sessão hoje ainda.</p>`;
}
$("#foco-lista").addEventListener("click", e => {
  const b = e.target.closest('[data-act="editar"]'); if (!b) return;
  const it = itens.find(i => i.id === b.closest(".item")?.dataset.id); if (it) abrirSessao(it);
});
export function iniciarFoco() {
  off = observar(iso(somarDias(new Date(), -60)), iso(new Date()), x => { itens = x.filter(i => i.tipo === "estudo"); render(); });
}
export function pararFoco() { off?.(); itens = []; cartoesMod?.pararCartoes(); }

/* ---------- Resumo da semana + desempenho por assunto ---------- */
let ultimoTexto = "";
function renderExtras() {
  const s = resumoSemana(itens), dif = s.min - s.anterior; ultimoTexto = s.texto;
  $("#foco-semana").innerHTML = `<div class="kpis"><div class="kpi"><strong>${s.min}</strong><span>min na semana</span></div>
    <div class="kpi"><strong>${s.dias}</strong><span>${s.dias === 1 ? "dia estudado" : "dias estudados"}</span></div>
    <div class="kpi"><strong>${dif > 0 ? "+" + dif : dif}</strong><span>min vs. semana passada</span></div></div>
    <p class="muted">${s.materia ? `Mais estudado: ${esc(s.materia.nome)} (${s.materia.min} min). ` : ""}${s.melhor ? `Melhor dia: ${s.melhor.nome} (${s.melhor.min} min).` : "Ainda sem sessões nesta semana."}</p>
    <button class="btn btn--fantasma" id="foco-copiar">Copiar resumo</button>`;
  const ms = porMateria(itens, 30), max = Math.max(1, ...ms.map(m => m.min));
  $("#foco-materias").innerHTML = ms.length ? ms.map(m => `<div class="catlin"><div class="catlin__t"><strong>${esc(m.nome)}</strong><span>${m.min} min</span></div>
    <div class="prog"><i style="width:${Math.round(m.min / max * 100)}%"></i></div>
    <p class="muted">${m.n} ${m.n === 1 ? "sessão" : "sessões"}${m.humor ? ` · sentiu-se ${emojiDe(m.humor)}` : ""}</p></div>`).join("")
    : `<p class="muted">Registre sessões com um assunto para ver aqui.</p>`;
}
$("#foco-semana").addEventListener("click", async e => {
  const b = e.target.closest("#foco-copiar"); if (!b) return;
  try { await navigator.clipboard.writeText(ultimoTexto); b.textContent = "Copiado"; } catch { b.textContent = "Não foi possível copiar"; }
});

/* ---------- Abas: Foco | Cartões ---------- */
let cartoesMod = null;
function aba(n) {
  ["foco", "cartoes"].forEach(x => ($("#aba-" + x).hidden = x !== n));
  document.querySelectorAll("[data-aba]").forEach(b => b.setAttribute("aria-pressed", b.dataset.aba === n));
  if (n === "cartoes") import("./cartoes.js").then(m => { cartoesMod = m; m.abrirCartoes(); });
}
document.querySelectorAll("[data-aba]").forEach(b => b.addEventListener("click", () => aba(b.dataset.aba)));
export function aoMostrar() {
  const p = sessionStorage.getItem("mr.aba"); if (p) { sessionStorage.removeItem("mr.aba"); aba(p); }
  if (sessionStorage.getItem("mr.iniciar")) { sessionStorage.removeItem("mr.iniciar"); aba("foco"); if (!rodando) iniciar(); }   // botão "Iniciar foco" do Hoje
}
aba("foco");
