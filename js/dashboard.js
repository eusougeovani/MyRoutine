// Hoje como painel: cartões de resumo (estilo KPI do Lumina), cada um leva ao lugar certo. Só aparecem os módulos ligados.
import { rosto } from "./humor-base.js";
import { prefs } from "./prefs.js";
import { esc } from "./lista.js";

const dm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
export function montarCartoes(r, mods) {
  const c = [], t = r.tarefas;
  c.push({ id: "tarefas", tom: "verde", titulo: "Tarefas", valor: t.total ? `${t.feitas}/${t.total}` : "—",
    legenda: t.total ? (t.feitas === t.total ? "tudo feito hoje" : "feitas hoje") : "nada para hoje", destino: "agenda" });
  if (mods.remedios) c.push({ id: "remedios", tom: "roxo", titulo: "Remédios",
    valor: r.remedios.pend ? String(r.remedios.pend) : (r.remedios.prox || (r.remedios.total ? "Em dia" : "—")),
    legenda: r.remedios.pend ? "para tomar agora" : r.remedios.prox ? "próximo horário" : r.remedios.total ? "tudo tomado" : "nenhum hoje", destino: "#remedios" });
  c.push({ id: "humor", tom: "laranja", titulo: "Humor", html: !!r.humor.n, valor: r.humor.n ? rosto(r.humor.ultimo) : "Registrar",
    legenda: r.humor.n ? `${r.humor.n} ${r.humor.n === 1 ? "registro" : "registros"} hoje` : "como você está?", destino: "#humor" });
  if (mods.estudos) c.push({ id: "estudos", tom: "roxo", titulo: "Estudos", valor: `${r.estudo.min} min`, legenda: r.estudo.min ? "de foco hoje" : "comece quando quiser", destino: "#estudos" });
  if (mods.estudos && r.cartoes > 0) c.push({ id: "cartoes", tom: "azul", titulo: "Cartões", valor: String(r.cartoes), legenda: "para revisar hoje", destino: "cartoes" });
  if (mods.trabalho) c.push({ id: "trabalho", tom: "azul", titulo: "Trabalho", valor: r.trabalho.prox ? (r.trabalho.prox.hora || "Hoje") : "—",
    legenda: r.trabalho.prox ? r.trabalho.prox.titulo : "sem compromissos", destino: "#trabalho" });
  if (mods.financas) c.push({ id: "financas", tom: "verde", titulo: "Finanças", valor: r.fin.n ? String(r.fin.n) : "Em dia",
    legenda: r.fin.n ? `${r.fin.n === 1 ? "conta" : "contas"} em 7 dias · ${dm(r.fin.prox.data)}` : "nenhuma conta próxima", destino: "#financas" });
  return c;
}

const I = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO = {
  tarefas: I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>'),
  remedios: I('<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)"/><path d="M9.2 14.8l5.6-5.6"/>'),
  humor: I('<circle cx="12" cy="12" r="9"/><path d="M8.5 14q3.5 3 7 0"/><circle cx="9" cy="10" r=".8" fill="currentColor"/><circle cx="15" cy="10" r=".8" fill="currentColor"/>'),
  estudos: I('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 3h6"/>'),
  cartoes: I('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5M3 16.5l9 5 9-5"/>'),
  trabalho: I('<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'),
  financas: I('<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.5h2"/>')
};
let ligado = false;
export function renderPainel(resumo, mods) {
  const el = document.getElementById("painel"); if (!el) return;
  if (!ligado) {
    ligado = true;
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-destino]"); if (!b) return; const d = b.dataset.destino;
      if (d === "agenda") document.getElementById("agenda-t")?.scrollIntoView({ behavior: "smooth" });
      else if (d === "cartoes") { sessionStorage.setItem("mr.aba", "cartoes"); location.hash = "#estudos"; }
      else location.hash = d;
    });
  }
  el.removeAttribute("aria-busy");
  el.innerHTML = montarCartoes(resumo, mods).filter(c => !(prefs().ocultos || []).includes(c.id)).map(c => `<button class="kpi-card kpi-card--${c.tom}" data-destino="${c.destino}">
    <span class="kpi-ic">${ICO[c.id]}</span><span class="kpi-tx"><span class="kpi-l">${c.titulo}</span>
    <strong class="kpi-v">${c.html ? c.valor : esc(c.valor)}</strong><span class="kpi-s">${esc(c.legenda)}</span></span></button>`).join("");
}
