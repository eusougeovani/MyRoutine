import { entrarComGoogle, sair, aoMudarUsuario } from "./firebase.js";
import { iniciarAgenda, pararAgenda, novaTarefa, aoMudarMeds } from "./agenda.js";
import { abrirLista } from "./meds-ui.js";
import { iniciarHumor, pararHumor } from "./humor.js";
import { reagendar, ativarAvisos, textoStatus } from "./scheduler.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let config = { appName: "My Routine" };
const TITULOS = { hoje: "Hoje", calendario: "Calendário", humor: "Humor", mais: "Mais" };

async function carregarConfig() {
  try { config = { ...config, ...(await (await fetch("config.json")).json()) }; } catch {}
  document.title = config.appName;
  $("#login-nome").textContent = config.appName;
}

/* ---------- Navegação por hash ---------- */
function rotear() {
  const view = TITULOS[location.hash.slice(1)] ? location.hash.slice(1) : "hoje";
  $$("[data-view]").forEach(s => (s.hidden = s.dataset.view !== view));
  $$("[data-nav]").forEach(a =>
    a.dataset.nav === view ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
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
$("#btn-novo").addEventListener("click", () => { $("#folha-aviso").hidden = true; folha.showModal(); });
$("#btn-fechar").addEventListener("click", () => folha.close());
$("#novo-tarefa").addEventListener("click", () => { folha.close(); novaTarefa(); });
$$("[data-novo]").forEach(b => b.addEventListener("click", () => ($("#folha-aviso").hidden = false)));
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
aoMudarMeds((m, l) => { ultimo = [m, l]; atualizarAvisos(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) atualizarAvisos(); });
$("#btn-meds").addEventListener("click", abrirLista);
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
    rotear();
    iniciarAgenda(); iniciarHumor();
  } else { pararAgenda(); pararHumor(); }
});

/* ---------- Service Worker ---------- */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js"));
}

carregarConfig();
