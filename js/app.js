import { entrarComGoogle, sair, aoMudarUsuario } from "./firebase.js";
import { iniciarAgenda, pararAgenda, novaTarefa, aoMudarMeds } from "./agenda.js";
import { abrirLista, abrirMed } from "./meds-ui.js";
import { iniciarTrabalho, pararTrabalho } from "./trabalho.js";
import { prefs, aplicar, salvar } from "./prefs.js";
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
const TITULOS = { hoje: "Hoje", calendario: "Calendário", humor: "Humor", mais: "Mais", trabalho: "Trabalho", estudos: "Estudos", financas: "Finanças" };

async function carregarConfig() {
  try { config = { ...config, ...(await (await fetch("config.json")).json()) }; } catch {}
  document.title = config.appName;
  $("#login-nome").textContent = config.appName;
}

/* ---------- Navegação por hash ---------- */
// Módulos só abrem seus listeners do Firestore quando visitados (poupa a cota gratuita)
// Áreas (Estudos, Finanças): o código só é baixado quando ela abre a área
const areas = {};
const area = async n => (areas[n] ||= await import(n === "estudos" ? "./areas/estudos/foco.js" : "./areas/financas/fin.js"));
function sob(view) {
  if (view === "humor" && !iniciados.has(view)) { iniciados.add(view); iniciarHumor(); }
  if (view === "trabalho" && !iniciados.has(view)) { iniciados.add(view); iniciarTrabalho(); }
  if (view === "estudos") { const novo = !iniciados.has(view); iniciados.add(view); area("estudos").then(m => { if (novo) m.iniciarFoco(); m.aoMostrar(); }); }
  if (view === "financas" && !iniciados.has(view)) { iniciados.add(view); area("financas").then(m => m.iniciarFin()); }
}
function rotear() {
  if (location.hash === "#nova") { location.hash = "#hoje"; novaTarefa(); return; }   // atalho do ícone
  let view = TITULOS[location.hash.slice(1)] ? location.hash.slice(1) : "hoje";
  if (view === "trabalho" && !mods.trabalho) view = "hoje";
  if (view === "estudos" && !mods.estudos) view = "hoje";
  if (view === "financas" && !mods.financas) view = "hoje";
  sob(view);
  if (view === "mais") pintarRapidos();
  $$("[data-view]").forEach(s => (s.hidden = s.dataset.view !== view));
  $$("[data-nav]").forEach(a =>
    a.dataset.nav === (["trabalho", "estudos", "financas"].includes(view) ? "mais" : view) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  $("#titulo-tela").textContent = TITULOS[view];
  $("#conteudo").scrollTo?.(0, 0); window.scrollTo(0, 0);
}
window.addEventListener("hashchange", rotear);

/* ---------- Cabeçalho do dia ---------- */
function atualizarDia(nome) {
  const agora = new Date(), h = agora.getHours();
  const turno = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  $("#saudacao").textContent = `${turno}${nome ? ", " + nome.split(" ")[0] : ""}.`;
  $("#data-hoje").textContent = agora.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
}

/* ---------- Folha "+" (placeholder das próximas etapas) ---------- */
const folha = $("#folha");
$("#btn-novo").addEventListener("click", () => folha.showModal());
$("#btn-fechar").addEventListener("click", () => folha.close());
$("#novo-tarefa").addEventListener("click", () => { folha.close(); novaTarefa(); });
$("#novo-remedio").addEventListener("click", () => { folha.close(); abrirMed(null); });
$("#novo-humor").addEventListener("click", () => {
  folha.close(); location.hash = "#humor"; setTimeout(() => $("#humor-niveis input")?.focus(), 80);
});
$("#novo-trabalho").addEventListener("click", () => { folha.close(); novaTarefa(undefined, "bloco"); });

$("#btn-config").addEventListener("click", abrirConfig);

/* ---------- Menu Mais: áreas (ligadas ou não), atalhos, ajustes rápidos, instalar ---------- */
const ABRIR = { trabalho: () => (location.hash = "#trabalho"), remedios: () => abrirLista(), estudos: () => (location.hash = "#estudos"), financas: () => (location.hash = "#financas") };
document.querySelectorAll("[data-area]").forEach(b => {
  const a = b.dataset.area, on = mods[a];
  b.classList.toggle("atalho--off", !on); b.querySelector(".atalho__s").textContent = on ? "" : "Desligado · toque para ativar";
  b.addEventListener("click", () => {
    if (on) return ABRIR[a]();
    if (confirm(`Ativar ${b.dataset.nome}?`)) { const p = prefs(); p.mods[a] = true; salvar(p); location.reload(); }
  });
});
$("#mais-humor").addEventListener("click", () => { location.hash = "#humor"; setTimeout(() => $("#humor-niveis input")?.focus(), 80); });
$("#mais-tarefa").addEventListener("click", () => novaTarefa());
$("#mais-cal").addEventListener("click", () => (location.hash = "#calendario"));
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
    $("#usuario-info").textContent = user.email || "";
    atualizarDia(user.displayName);
    iniciarAgenda({ meds: mods.remedios, fin: mods.financas }); iniciarPendencias(); rotear();
  } else { pararAgenda(); pararHumor(); pararTrabalho(); areas.estudos?.pararFoco(); areas.financas?.pararFin(); pararPendencias(); iniciados.clear(); }
});

/* ---------- Service Worker ---------- */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").then(observarSW));
}

carregarConfig();
