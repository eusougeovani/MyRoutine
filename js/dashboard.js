// Hoje como painel: cartões de resumo, cada um leva ao lugar certo. Só aparecem os módulos ligados.
import { rosto } from "./humor-base.js";
import { esc } from "./lista.js";

const dm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
export function montarCartoes(r, mods) {
  const c = [], t = r.tarefas;
  c.push({ id: "tarefas", titulo: "Tarefas", valor: t.total ? `${t.feitas}/${t.total}` : "—",
    legenda: t.total ? (t.feitas === t.total ? "tudo feito hoje" : "feitas hoje") : "nada para hoje", destino: "agenda" });
  if (mods.remedios) c.push({ id: "remedios", titulo: "Remédios",
    valor: r.remedios.pend ? String(r.remedios.pend) : (r.remedios.prox || (r.remedios.total ? "Em dia" : "—")),
    legenda: r.remedios.pend ? "para tomar agora" : r.remedios.prox ? "próximo horário" : r.remedios.total ? "tudo tomado" : "nenhum hoje", destino: "remedios" });
  c.push({ id: "humor", titulo: "Humor", html: !!r.humor.n, valor: r.humor.n ? rosto(r.humor.ultimo) : "Registrar",
    legenda: r.humor.n ? `${r.humor.n} ${r.humor.n === 1 ? "registro" : "registros"} hoje` : "como você está?", destino: "#humor" });
  if (mods.estudos) c.push({ id: "estudos", titulo: "Estudos", valor: `${r.estudo.min} min`, legenda: r.estudo.min ? "de foco hoje" : "comece quando quiser", destino: "#estudos" });
  if (mods.estudos && r.cartoes > 0) c.push({ id: "cartoes", titulo: "Cartões", valor: String(r.cartoes), legenda: "para revisar hoje", destino: "cartoes" });
  if (mods.trabalho) c.push({ id: "trabalho", titulo: "Trabalho", valor: r.trabalho.prox ? (r.trabalho.prox.hora || "Hoje") : "—",
    legenda: r.trabalho.prox ? r.trabalho.prox.titulo : "sem compromissos", destino: "#trabalho" });
  if (mods.financas) c.push({ id: "financas", titulo: "Finanças", valor: r.fin.n ? String(r.fin.n) : "Em dia",
    legenda: r.fin.n ? `${r.fin.n === 1 ? "conta" : "contas"} em 7 dias · ${esc(dm(r.fin.prox.data))}` : "nenhuma conta próxima", destino: "#financas" });
  return c;
}

let ligado = false;
export function renderPainel(resumo, mods) {
  const el = document.getElementById("painel"); if (!el) return;
  if (!ligado) {
    ligado = true;
    el.addEventListener("click", async e => {
      const b = e.target.closest("[data-destino]"); if (!b) return; const d = b.dataset.destino;
      if (d === "agenda") document.getElementById("agenda-t")?.scrollIntoView({ behavior: "smooth" });
      else if (d === "remedios") (await import("./meds-ui.js")).abrirLista();
      else if (d === "cartoes") { sessionStorage.setItem("mr.aba", "cartoes"); location.hash = "#estudos"; }
      else location.hash = d;
    });
  }
  el.innerHTML = montarCartoes(resumo, mods).map(c => `<button class="painel__c" data-destino="${c.destino}">
    <span class="painel__t">${c.titulo}</span><strong class="painel__v">${c.html ? c.valor : esc(c.valor)}</strong>
    <span class="painel__l">${esc(c.legenda).replace(/&amp;middot;/g, "·")}</span></button>`).join("");
}
