// "Ficaram para trás" (últimos 30 dias, sem bronca) e caixa "Para depois" (tarefas sem data)
import { observar, atualizar, criar } from "./dados.js";
import { iso, somarDias } from "./datas.js";
import { listaHTML } from "./lista.js";
import { registrar, cliqueItem } from "./agenda.js";

export const SEM_DATA = "0000-00-00";
const $ = (s, r = document) => r.querySelector(s);
let off1, off2, entrada = [], atras = [];

const abertas = a => a.filter(i => !i.feito && !(i.tipo === "trabalho" && i.cat === "pausa"));
function render() {
  const a = abertas(atras), e = abertas(entrada);
  $("#atrasadas").innerHTML = a.length ? `<div class="suave"><p class="pend__t">Ficaram para trás (${a.length})</p>
    ${listaHTML(a)}<button class="btn" id="mover-hoje">Trazer tudo para hoje</button></div>` : "";
  $("#entrada-n").textContent = e.length ? ` (${e.length})` : "";
  $("#entrada-lista").innerHTML = listaHTML(e);
}
$("#atrasadas").addEventListener("click", e => {
  if (e.target.closest("#mover-hoje")) { const h = iso(new Date()); abertas(atras).forEach(i => atualizar(i.id, { data: h })); }
  else cliqueItem(e);
});
$("#entrada-lista").addEventListener("click", cliqueItem);
$("#entrada-form").addEventListener("submit", e => {
  e.preventDefault(); const f = e.target, t = f.t.value.trim(); if (!t) return;
  criar({ tipo: "tarefa", titulo: t, data: SEM_DATA, hora: null, horaFim: null, passos: [], feito: false });
  f.reset(); f.t.focus();
});

export function iniciarPendencias() {
  const hoje = new Date();
  off1 = observar(iso(somarDias(hoje, -30)), iso(somarDias(hoje, -1)), x => { atras = x; registrar(x); render(); });
  off2 = observar(SEM_DATA, SEM_DATA, x => { entrada = x; registrar(x); render(); });
}
export function pararPendencias() { off1?.(); off2?.(); atras = entrada = []; }
