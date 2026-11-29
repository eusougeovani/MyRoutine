import { observar, observarMeds, salvarMed } from "./dados.js";
import { iso, deIso, somarDias, fmt } from "./datas.js";
import { listaHTML, esc } from "./lista.js";
import { abrirMed } from "./meds-ui.js";
import { novaTarefa, registrar, cliqueItem } from "./agenda.js";

const $ = (s, r = document) => r.querySelector(s);
let off1, off2, itens = [], cuidados = [];

function renderItens() {
  const h = iso(new Date()), hoje = itens.filter(i => i.data === h);
  $("#trab-hoje").innerHTML = hoje.length ? listaHTML(hoje) : `<p class="muted">Nada de trabalho marcado para hoje.</p>`;
  const por = {}; itens.filter(i => i.data > h).forEach(i => (por[i.data] ||= []).push(i));
  const dias = Object.keys(por).sort();
  $("#trab-prox").innerHTML = dias.length ? dias.map(d =>
    `<section class="dia"><h4>${fmt(deIso(d), { weekday: "long", day: "numeric" })}</h4>${listaHTML(por[d])}</section>`).join("")
    : `<p class="muted">Nada nos próximos 7 dias.</p>`;
}
function renderCuidados() {
  $("#trab-cuidados").innerHTML = cuidados.length ? cuidados.map(m => `
    <button class="cartao" data-id="${m.id}" data-cat="${m.cat}"><strong>${esc(m.nome)}</strong>
    <span class="muted">${(m.horarios || []).join(", ")}${m.ativo === false ? " · pausado" : ""}</span></button>`).join("") : "";
  $("#cuidado-sug").hidden = cuidados.length > 0;
}

$("#trab-novo").addEventListener("click", () => novaTarefa(undefined, "bloco"));
$("#cuidado-novo").addEventListener("click", () => abrirMed(null, "agua"));
$("#trab-cuidados").addEventListener("click", e => { const b = e.target.closest("[data-id]"); if (b) abrirMed(b.dataset.id, b.dataset.cat); });
$("#trab-hoje").addEventListener("click", cliqueItem);
$("#trab-prox").addEventListener("click", cliqueItem);
$("#cuidado-sug-btn").addEventListener("click", () => {
  const base = { dose: "", dias: [1, 2, 3, 4, 5], inicio: iso(new Date()), fim: null, ativo: true };
  salvarMed(null, { ...base, nome: "Beber água", cat: "agua", horarios: ["10:00", "15:00"] });
  salvarMed(null, { ...base, nome: "Almoço", cat: "refeicao", horarios: ["12:30"] });
  salvarMed(null, { ...base, nome: "Pausa para alongar", cat: "pausa", horarios: ["15:30"] });
});

export function iniciarTrabalho() {
  const h = iso(new Date());
  off1 = observar(h, iso(somarDias(new Date(), 7)), x => { itens = x.filter(i => i.tipo === "trabalho"); registrar(itens); renderItens(); });
  off2 = observarMeds(m => { cuidados = m.filter(x => x.cat && x.cat !== "remedio"); renderCuidados(); });
}
export function pararTrabalho() { off1?.(); off2?.(); itens = cuidados = []; }
