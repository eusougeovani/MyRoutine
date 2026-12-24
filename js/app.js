import { entrarComGoogle, sair, aoMudarUsuario } from "./firebase.js";
import { iniciarAgenda, pararAgenda, novaTarefa, aoMudarMeds } from "./agenda.js";
import { abrirMed } from "./meds-ui.js";
import { iso, inicioSemana, somarDias } from "./datas.js";
import { atualizarClima } from "./clima.js";
import { iniciarToast } from "./toast.js";
import { iniciarRapido } from "./rapido.js";
import { iniciarBusca, abrirBusca } from "./busca.js";
import { iniciarGestos } from "./gestos.js";
import { aviso } from "./avisos.js";
import { iniciarTrabalho, pararTrabalho } from "./trabalho.js";
import { prefs, aplicar, salvar } from "./prefs.js";
import "./calma-ler.js";
import { abrirConfig } from "./config-ui.js";
import { iniciarPendencias, pararPendencias } from "./pendencias.js";
import { iniciarPWA, observarSW } from "./pwa.js";
import { iniciarHumor, pararHumor } from "./humor.js";
import { reagendar, ativarAvisos, textoStatus } from "./scheduler.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

aplicar();
const mods = prefs().mods, iniciados = new Set();
let config = { appName: "My Routine" };
const TITULOS = { hoje: "Hoje", calendario: "Calendário", humor: "Humor", mais: "Mais", trabalho: "Trabalho", estudos: "Estudos", financas: "Finanças", remedios: "Remédios", relatorio: "Relatório" };

async function carregarConfig() {
  try { config = { ...config, ...(await (await fetch("config.json")).json()) }; } catch {}
  document.title = config.appName;
  $("#login-nome").textContent = config.appName;
}

/* ---------- Navegação por hash ---------- */
// Módulos só abrem seus listeners do Firestore quando visitados (poupa a cota gratuita)
// Áreas (Estudos, Finanças): o código só é baixado quando ela abre a área
const areas = {};
const CAMINHOS = { estudos: "./areas/estudos/foco.js", financas: "./areas/financas/fin.js", remedios: "./areas/remedios/remedios.js", relatorio: "./areas/relatorio/relatorio.js" };
const area = async n => (areas[n] ||= await import(CAMINHOS[n]));
function sob(view) {
  if (view === "humor" && !iniciados.has(view)) { iniciados.add(view); iniciarHumor(); }
  if (view === "trabalho" && !iniciados.has(view)) { iniciados.add(view); iniciarTrabalho(); }
  if (view === "estudos") { const novo = !iniciados.has(view); iniciados.add(view); area("estudos").then(m => { if (novo) m.iniciarFoco(); m.aoMostrar(); }); }
  if (view === "financas") { const novo = !iniciados.has(view); iniciados.add(view); area("financas").then(m => { if (novo) m.iniciarFin(); m.aoMostrar?.(); }); }
  if (view === "remedios" && !iniciados.has(view)) { iniciados.add(view); area("remedios").then(m => m.iniciarRemedios()); }
  if (view === "relatorio" && !iniciados.has(view)) { iniciados.add(view); area("relatorio").then(m => m.iniciarRelatorio()); }
}
function rotear() {
  if (location.hash === "#nova") { location.hash = "#hoje"; novaTarefa(); return; }   // atalho do ícone
  let view = TITULOS[location.hash.slice(1)] ? location.hash.slice(1) : "hoje";
  if (view === "trabalho" && !mods.trabalho) view = "hoje";
  if (view === "estudos" && !mods.estudos) view = "hoje";
  if (view === "financas" && !mods.financas) view = "hoje";
  if (view === "remedios" && !mods.remedios) view = "hoje";
  sob(view);
  if (view === "mais") { pintarRapidos(); pintarRelogio(true); }
  $$("[data-view]").forEach(s => (s.hidden = s.dataset.view !== view));
  marcarNav(view);
  $("#titulo-tela").textContent = TITULOS[view];
  $("#conteudo").scrollTo?.(0, 0); window.scrollTo(0, 0);
}
window.addEventListener("hashchange", rotear);

/* ---------- Cabeçalho do dia ---------- */
function atualizarDia(nome) {
  const agora = new Date(), h = agora.getHours();
  const turno = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  $("#hero-k").textContent = turno; $("#hero-t").textContent = `${nome ? nome.split(" ")[0] + ", como" : "Como"} está o seu dia?`;
  $("#data-hoje").textContent = agora.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
}

/* ---------- Folha "+" (placeholder das próximas etapas) ---------- */
const folha = $("#folha");
$("#btn-novo").addEventListener("click", () => folha.showModal());
$("#novo-tarefa").addEventListener("click", () => { folha.close(); novaTarefa(); });
$("#novo-remedio").addEventListener("click", () => { folha.close(); abrirMed(null); });
$("#novo-humor").addEventListener("click", () => {
  folha.close(); location.hash = "#humor"; setTimeout(() => $("#humor-niveis input")?.focus(), 80);
});
$("#novo-trabalho").addEventListener("click", () => { folha.close(); novaTarefa(undefined, "bloco"); });

$("#btn-config").addEventListener("click", abrirConfig);

/* ---------- Menu Mais: áreas (ligadas ou não), atalhos, ajustes rápidos, instalar ---------- */
const ABRIR = { trabalho: () => (location.hash = "#trabalho"), remedios: () => (location.hash = "#remedios"), estudos: () => (location.hash = "#estudos"), financas: () => (location.hash = "#financas") };
document.querySelectorAll("[data-area]").forEach(b => {
  const a = b.dataset.area, on = mods[a];
  b.classList.toggle("menu--off", !on); b.querySelector(".menu__s").textContent = on ? "" : "Desligado · toque para ativar";
  b.addEventListener("click", () => {
    if (on) return ABRIR[a]();
    if (confirm(`Ativar ${b.dataset.nome}?`)) { const p = prefs(); p.mods[a] = true; salvar(p); location.reload(); }
  });
});
$("#mais-humor").addEventListener("click", () => { location.hash = "#humor"; setTimeout(() => $("#humor-niveis input")?.focus(), 80); });
$("#mais-tarefa").addEventListener("click", () => novaTarefa());
$("#mais-cal").addEventListener("click", () => (location.hash = "#calendario"));
$("#mais-rel").addEventListener("click", () => (location.hash = "#relatorio"));
$("#mais-busca").addEventListener("click", () => abrirBusca());
$("#mais-depois").addEventListener("click", () => {
  location.hash = "#hoje";
  setTimeout(() => { const d = $("#entrada"); d.open = true; d.scrollIntoView({ behavior: "smooth" }); d.querySelector("input")?.focus(); }, 120);
});
function pintarRapidos() {
  const p = prefs();
  document.querySelectorAll("[data-qtexto]").forEach(b => b.setAttribute("aria-pressed", b.dataset.qtexto === p.texto));
  $("#q-suave").setAttribute("aria-pressed", p.suave); $("#q-calmo").setAttribute("aria-pressed", p.calmo);
}
document.querySelectorAll("[data-qtexto]").forEach(b => b.addEventListener("click", () => { const p = prefs(); p.texto = b.dataset.qtexto; salvar(p); pintarRapidos(); }));
$("#q-suave").addEventListener("click", () => { const p = prefs(); p.suave = !p.suave; salvar(p); pintarRapidos(); });
$("#q-calmo").addEventListener("click", () => { const p = prefs(); p.calmo = !p.calmo; salvar(p); pintarRapidos(); });
let adiado = null;   // "Instalar o app" aparece quando o navegador permite
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); adiado = e; $("#btn-instalar").hidden = false; });
window.addEventListener("appinstalled", () => { adiado = null; $("#btn-instalar").hidden = true; });
$("#btn-instalar").addEventListener("click", async () => { if (!adiado) return; adiado.prompt(); await adiado.userChoice.catch(() => {}); adiado = null; $("#btn-instalar").hidden = true; });

$("#novo-financas").addEventListener("click", () => { folha.close(); area("financas").then(m => m.abrirLanc()); });

$("#novo-estudos").addEventListener("click", () => { folha.close(); location.hash = "#estudos"; });
document.querySelectorAll("[data-modulo]").forEach(el => (el.hidden = !mods[el.dataset.modulo]));
$("#cartao-avisos").hidden = !(mods.remedios || mods.trabalho || mods.financas);
iniciarPWA();
folha.addEventListener("click", e => { if (e.target === folha) folha.close(); });

/* ---------- Login ---------- */
$("#btn-entrar").addEventListener("click", async () => {
  const erro = $("#login-erro"); erro.hidden = true;
  try { await entrarComGoogle(); }
  catch (e) {
    if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return;
    erro.textContent = "Não foi possível entrar. Verifique a internet e tente de novo.";
    erro.hidden = false;
  }
});
$("#btn-sair").addEventListener("click", () => sair());

/* ---------- Remédios e avisos ---------- */
let ultimo = [[], []];
async function atualizarAvisos() {
  try { $("#avisos-status").textContent = textoStatus(await reagendar(...ultimo)); } catch (e) { console.error(e); }
}
aoMudarMeds((m, l, x) => { ultimo = [m, l, x || []]; atualizarAvisos(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) atualizarAvisos(); });

$("#btn-avisos").addEventListener("click", async () => {
  const r = await ativarAvisos();
  if (r !== "ok") $("#avisos-status").textContent = "Não foi possível ativar. Libere as notificações nas configurações do aparelho.";
  else atualizarAvisos();
});

aoMudarUsuario(user => {
  $("#tela-login").hidden = !!user;
  $("#tela-app").hidden = !user;
  if (user) {
    $("#usuario-info").textContent = user.email || ""; $("#perfil-nome").textContent = user.displayName || "Minha conta"; pintarAvatar(user); rodarClima(); onboarding();
    atualizarDia(user.displayName);
    iniciarAgenda({ meds: mods.remedios, fin: mods.financas }); iniciarPendencias(); rotear();
  } else { pararAgenda(); pararHumor(); pararTrabalho(); areas.estudos?.pararFoco(); areas.financas?.pararFin(); areas.remedios?.pararRemedios(); areas.relatorio?.pararRelatorio(); pararPendencias(); iniciados.clear(); }
});

/* ---------- Service Worker ---------- */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").then(observarSW));
}

carregarConfig();

/* ---------- Visual estilo Lumina: avatar, relógio, atalhos do Hoje e janelas com botão de fechar ---------- */
function pintarAvatar(user) {
  document.querySelectorAll("[data-avatar]").forEach(el => {
    if (user.photoURL) { el.style.backgroundImage = `url(${JSON.stringify(user.photoURL)})`; el.textContent = ""; }
    else { el.style.backgroundImage = ""; el.textContent = ((user.displayName || user.email || "?").trim()[0] || "?").toUpperCase(); }
  });
}
function pintarRelogio(forcar) {
  if (!forcar && $("[data-view='mais']").hidden) return;   // o relógio só se atualiza com o Mais aberto
  const a = new Date(), p = n => String(n).padStart(2, "0"), i0 = inicioSemana(a), L = ["S", "T", "Q", "Q", "S", "S", "D"];
  $("#relogio-h").innerHTML = `${p(a.getHours())}<span class="dois">:</span>${p(a.getMinutes())}`;
  $("#relogio-d").textContent = a.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("#relogio-semana").innerHTML = L.map((l, i) => { const d = somarDias(i0, i); return `<div class="semana__d ${iso(d) === iso(a) ? "semana__d--hoje" : ""}"><small>${l}</small><b>${d.getDate()}</b></div>`; }).join("");
}
setInterval(pintarRelogio, 15000);
$("#hero-foco").addEventListener("click", () => { sessionStorage.setItem("mr.iniciar", "1"); location.hash = "#estudos"; });
$("#hero-humor").addEventListener("click", () => { location.hash = "#humor"; setTimeout(() => $("#humor-niveis input")?.focus(), 80); });
document.querySelectorAll("dialog.folha").forEach(d => {
  const x = document.createElement("button"); x.type = "button"; x.className = "folha__x"; x.setAttribute("aria-label", "Fechar"); x.textContent = "×";
  x.addEventListener("click", () => d.close()); d.prepend(x);
});

/* ---------- Clima ao lado da data (só depois que ela tocar em "Ativar clima") ---------- */
const elClima = $("#clima");
const rodarClima = (pedir = false) => atualizarClima(elClima, prefs().clima, { pedir }).catch(() => {});
document.addEventListener("clima-mudou", e => rodarClima(e.detail.pedir));
document.addEventListener("visibilitychange", () => { if (!document.hidden && prefs().clima === 1) rodarClima(); });
elClima.addEventListener("click", async e => {
  if (!e.target.closest(".clima__btn")) return;
  const p = prefs(); p.clima = 1; salvar(p);
  if (!(await atualizarClima(elClima, 1, { pedir: true }))) { p.clima = 0; salvar(p); }
});

/* =====================================================================
   UX: barra personalizável, botão voltar, avisos, busca, gestos e boas-vindas
   ===================================================================== */
const I = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const SLOTS = {
  humor: ["#humor", "Humor", I('<circle cx="12" cy="12" r="9"/><path d="M8.5 14q3.5 3 7 0"/><circle cx="9" cy="10" r=".8" fill="currentColor"/><circle cx="15" cy="10" r=".8" fill="currentColor"/>')],
  estudos: ["#estudos", "Estudos", I('<path d="M3 8l9-4 9 4-9 4z"/><path d="M7 10.5V15c0 1.2 2.2 2.5 5 2.5s5-1.3 5-2.5v-4.5"/>')],
  financas: ["#financas", "Finanças", I('<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.5h2"/>')],
  remedios: ["#remedios", "Remédios", I('<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)"/><path d="M9.2 14.8l5.6-5.6"/>')],
  trabalho: ["#trabalho", "Trabalho", I('<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>')]
};
const viewAtual = () => (TITULOS[location.hash.slice(1)] ? location.hash.slice(1) : "hoje");
// Item ativo da barra e botão "voltar" (aparece fora das telas principais; o botão "voltar" do Android também funciona)
function marcarNav(view) {
  const slot = $("[data-slot]").dataset.nav, MAIS = ["trabalho", "estudos", "financas", "remedios", "relatorio", "humor"];
  const alvo = view === slot ? view : MAIS.includes(view) ? "mais" : view;
  $$("[data-nav]").forEach(a => (a.dataset.nav === alvo ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  $("#voltar").hidden = ["hoje", "calendario", "mais", slot].includes(view);
}
function pintarBarra() {   // o 4º atalho da barra é escolhido nas Configurações
  let k = prefs().atalho; if (!SLOTS[k] || (k !== "humor" && !mods[k])) k = "humor";
  const a = $("[data-slot]"); a.href = SLOTS[k][0]; a.dataset.nav = k; a.innerHTML = `${SLOTS[k][2]}<span>${SLOTS[k][1]}</span>`; marcarNav(viewAtual());
}
document.addEventListener("prefs-mudou", pintarBarra); pintarBarra();
$("#voltar").addEventListener("click", () => (history.length > 1 ? history.back() : (location.hash = "#hoje")));

// Tela vazia do Hoje: ações para começar
document.querySelectorAll("[data-guia]").forEach(b => b.addEventListener("click", () => {
  const a = b.dataset.guia;
  if (a === "tarefa") novaTarefa(); else if (a === "humor") location.hash = "#humor"; else if (a === "remedio") abrirMed(null);
  else if (a === "conta") { sessionStorage.setItem("mr.faba", "contas"); location.hash = "#financas"; }
}));

// Primeira vez: escolher o que quer ver (Hoje, Calendário e Humor sempre ficam)
const onb = $("#onb-dlg");
function onboarding() {
  if (prefs().onb) return;
  onb.querySelectorAll("[data-onb]").forEach(c => (c.checked = !!mods[c.dataset.onb]));
  setTimeout(() => { if (!onb.open) onb.showModal(); }, 700);
}
$("#onb-ok").addEventListener("click", () => {
  const p = prefs(); let mudou = false;
  onb.querySelectorAll("[data-onb]").forEach(c => { if (p.mods[c.dataset.onb] !== c.checked) mudou = true; p.mods[c.dataset.onb] = c.checked; });
  p.onb = true; salvar(p); onb.close(); if (mudou) location.reload();
});
$("#onb-pular").addEventListener("click", () => onb.close());
onb.addEventListener("close", () => { const p = prefs(); if (!p.onb) { p.onb = true; salvar(p); } });

iniciarToast(); iniciarRapido(); iniciarBusca(); iniciarGestos();
document.querySelectorAll("dialog.folha").forEach(d => { const h = d.querySelector("h3"); if (h && d.id) { h.id ||= `${d.id}-t`; d.setAttribute("aria-labelledby", h.id); } });   // leitores de tela anunciam o título
let ultimoErro = 0;   // falha inesperada (rede, permissão): avisa em vez de ficar em silêncio
window.addEventListener("unhandledrejection", () => { if (Date.now() - ultimoErro > 5000) { ultimoErro = Date.now(); aviso("Não consegui concluir agora. Verifique a internet e tente de novo."); } });
